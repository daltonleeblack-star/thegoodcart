"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { runJob } from "@/lib/automation/engine";
import { fail, num, refresh, str } from "../../_lib";

export async function jobControl(fd: FormData) {
  const user = await requireStaff("automation:manage");
  const key = str(fd, "key")!;
  const op = str(fd, "op");
  const back = str(fd, "back") ?? "/admin/automation";
  if (op === "pause" || op === "resume") {
    await db.automationJob.update({ where: { key }, data: { isPaused: op === "pause", ...(op === "resume" ? { nextRunAt: new Date(), consecutiveFailures: 0 } : {}) } });
    await logActivity(user, `job.${op}`, `${op === "pause" ? "Paused" : "Resumed"} job ${key}`, { entityType: "AutomationJob" });
  } else if (op === "run") {
    const r = await runJob(key, `MANUAL:${user.id}`);
    await logActivity(user, "job.run", `Ran ${key} manually: ${r && "status" in r ? r.status : "skipped"}`, { entityType: "AutomationJob" });
  } else if (op === "unlock") {
    await db.automationJob.update({ where: { key }, data: { lockedUntil: null } });
    await logActivity(user, "job.unlock", `Cleared the run lock on ${key}`, { entityType: "AutomationJob" });
  }
  refresh("/admin/automation");
  redirect(`${back}${back.includes("?") ? "&" : "?"}saved=1`);
}

export async function saveJobConfig(fd: FormData) {
  const user = await requireStaff("automation:manage");
  const key = str(fd, "key")!;
  const raw = str(fd, "config") ?? "{}";
  try { JSON.parse(raw); } catch { fail(`/admin/automation/${key}`, "Config must be valid JSON."); }
  const interval = num(fd, "intervalMinutes");
  if (!interval || interval < 5) fail(`/admin/automation/${key}`, "Interval must be at least 5 minutes.");
  await db.automationJob.update({ where: { key }, data: { config: raw, intervalMinutes: Math.round(interval) } });
  await logActivity(user, "job.config", `Updated ${key} schedule/config`, { entityType: "AutomationJob", details: { config: raw, intervalMinutes: interval } });
  redirect(`/admin/automation/${key}?saved=1`);
}
