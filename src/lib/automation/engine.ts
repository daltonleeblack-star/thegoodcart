import { db } from "@/lib/db";
import { raiseAlert, resolveAlertByKey } from "@/lib/log";
import { parseJson } from "@/lib/json";
import { JOBS, getJobDef } from "./jobs";
import { isDue, isScheduledTrigger } from "./schedule";

/** Make sure every job defined in code has a row (so it can be paused, configured and audited). */
export async function syncJobRegistry() {
  for (const j of JOBS) {
    await db.automationJob.upsert({
      where: { key: j.key },
      update: { name: j.name, description: j.description },
      create: { key: j.key, name: j.name, description: j.description, intervalMinutes: j.intervalMinutes, nextRunAt: new Date() },
    });
  }
}

/**
 * Run one job with an overlap lock, a JobRun record, log capture, failure counting and alerts.
 * Manual runs work even when a job is paused (an admin asked for it explicitly).
 */
export async function runJob(key: string, triggeredBy = "SCHEDULER") {
  const def = getJobDef(key);
  if (!def) throw new Error(`Unknown job ${key}`);
  const job = await db.automationJob.findUniqueOrThrow({ where: { key } });
  if (job.isPaused && triggeredBy === "SCHEDULER") return null;

  const now = new Date();
  const lockUntil = new Date(now.getTime() + 30 * 60_000);
  const locked = await db.automationJob.updateMany({ where: { id: job.id, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] }, data: { lockedUntil: lockUntil } });
  if (!locked.count) return { skipped: true, reason: "Already running" };

  const lines: string[] = [];
  const log = (l: string) => {
    lines.push(`${new Date().toISOString().slice(11, 19)} ${l}`);
    if (lines.length > 500) lines.shift();
    // Also print it, so Vercel's runtime logs show progress even if the run is cut off before the JobRun row is saved.
    console.log(`[job:${key}] ${l}`);
  };
  const scheduled = isScheduledTrigger(triggeredBy);
  const run = await db.jobRun.create({ data: { jobId: job.id, status: "RUNNING", triggeredBy } });
  const started = Date.now();
  try {
    const result = await def.run({ log, config: parseJson(job.config, {}), triggeredBy });
    const status = result.status ?? "SUCCESS";
    await db.jobRun.update({ where: { id: run.id }, data: { status, finishedAt: new Date(), stats: JSON.stringify(result.stats ?? {}), log: JSON.stringify(lines) } });
    await db.automationJob.update({ where: { id: job.id }, data: { lastRunAt: now, lastStatus: status, lastDurationMs: Date.now() - started, consecutiveFailures: 0, lockedUntil: null, ...(scheduled ? { nextRunAt: new Date(now.getTime() + job.intervalMinutes * 60_000) } : {}) } });
    await resolveAlertByKey(`job-failed:${key}`);
    return { status, stats: result.stats, log: lines };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    log(`ERROR ${msg}`);
    const failures = job.consecutiveFailures + 1;
    // Back off on repeated failure: 1x, 2x, 4x… the interval, capped at 24h.
    const backoff = Math.min(job.intervalMinutes * 2 ** (failures - 1), 24 * 60);
    await db.jobRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), error: msg, log: JSON.stringify(lines) } });
    await db.automationJob.update({ where: { id: job.id }, data: { lastRunAt: now, lastStatus: "FAILED", lastDurationMs: Date.now() - started, consecutiveFailures: failures, lockedUntil: null, ...(scheduled ? { nextRunAt: new Date(now.getTime() + backoff * 60_000) } : {}) } });
    await raiseAlert({ severity: failures >= 3 ? "CRITICAL" : "WARNING", type: "JOB_FAILED", message: `${def.name} failed${failures > 1 ? ` ${failures} times in a row` : ""}: ${msg}`, entityType: "AutomationJob", entityId: job.id, dedupeKey: `job-failed:${key}` });
    return { status: "FAILED", error: msg, log: lines };
  }
}

/** Called by the worker loop or /api/cron. Runs every unpaused job whose nextRunAt has passed. */
export async function runDueJobs(triggeredBy = "SCHEDULER") {
  await syncJobRegistry();
  const now = new Date();
  const due = (await db.automationJob.findMany({ where: { isPaused: false } })).filter((j) => isDue(j, now));
  const results: Record<string, unknown> = {};
  for (const j of due) results[j.key] = await runJob(j.key, triggeredBy);
  return results;
}
