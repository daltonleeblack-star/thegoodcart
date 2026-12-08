/**
 * Vercel Hobby cron fires once a day, anywhere inside the scheduled hour. A daily job whose
 * nextRunAt is "last run + 24h" can then look a few seconds or minutes early on the next tick
 * and wait a whole extra day. Treat a job as due when it is within a small grace window:
 * 10% of its interval, capped at 60 minutes.
 */
export function graceMs(intervalMinutes: number): number {
  return Math.min(intervalMinutes * 0.1, 60) * 60_000;
}

export function isDue(job: { nextRunAt: Date | null; intervalMinutes: number }, now: Date): boolean {
  if (!job.nextRunAt) return true;
  return job.nextRunAt.getTime() <= now.getTime() + graceMs(job.intervalMinutes);
}

/** Manual runs from Admin shouldn't push the regular schedule back. */
export const isScheduledTrigger = (triggeredBy: string) => triggeredBy === "SCHEDULER" || triggeredBy === "CRON";
