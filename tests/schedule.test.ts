import { test } from "node:test";
import assert from "node:assert/strict";
import { isDue, graceMs, isScheduledTrigger } from "../src/lib/automation/schedule";

const at = (s: string) => new Date(s);

test("daily job is due when the next cron tick lands a little early", () => {
  // Last run 11:32:00 → nextRunAt 11:32:00 next day; cron fires at 11:31:56.
  assert.equal(isDue({ nextRunAt: at("2026-12-08T11:32:00Z"), intervalMinutes: 1440 }, at("2026-12-08T11:31:56Z")), true);
  // Hobby can fire anywhere in the hour.
  assert.equal(isDue({ nextRunAt: at("2026-12-08T11:59:00Z"), intervalMinutes: 1440 }, at("2026-12-08T11:00:00Z")), true);
});

test("daily job is not due hours early", () => {
  assert.equal(isDue({ nextRunAt: at("2026-12-08T20:48:00Z"), intervalMinutes: 1440 }, at("2026-12-08T11:32:00Z")), false);
});

test("grace is 10% of the interval, capped at an hour", () => {
  assert.equal(graceMs(15), 1.5 * 60_000);
  assert.equal(graceMs(1440), 60 * 60_000);
  assert.equal(graceMs(7 * 24 * 60), 60 * 60_000);
});

test("null nextRunAt is due; only cron/scheduler runs move the schedule", () => {
  assert.equal(isDue({ nextRunAt: null, intervalMinutes: 60 }, new Date()), true);
  assert.equal(isScheduledTrigger("CRON"), true);
  assert.equal(isScheduledTrigger("SCHEDULER"), true);
  assert.equal(isScheduledTrigger("MANUAL:abc"), false);
});
