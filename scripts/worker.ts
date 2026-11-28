// Background scheduler. Run alongside the web app: `npm run worker`.
// On serverless hosts use /api/cron instead (see docs/DEPLOYMENT.md).
import { runDueJobs } from "@/lib/automation/engine";
import { db } from "@/lib/db";

const TICK_MS = 60_000;
let stopping = false;

async function tick() {
  try {
    const results = await runDueJobs("SCHEDULER");
    for (const [key, r] of Object.entries(results)) console.log(`[worker] ${key}:`, JSON.stringify(r && typeof r === "object" && "status" in r ? { status: (r as { status: string }).status } : r));
  } catch (e) {
    console.error("[worker] tick failed", e);
  }
}

async function main() {
  console.log("[worker] The Good Cart scheduler started");
  while (!stopping) {
    await tick();
    await new Promise((r) => setTimeout(r, TICK_MS));
  }
  await db.$disconnect();
}

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { stopping = true; console.log("[worker] stopping after current tick"); });
main();
