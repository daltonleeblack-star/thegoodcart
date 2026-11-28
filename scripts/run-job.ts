// Run one automation job now: `npm run job -- deal-lifecycle`
import { runJob, syncJobRegistry } from "@/lib/automation/engine";
import { JOBS } from "@/lib/automation/jobs";

const key = process.argv[2];
if (!key) { console.log("Usage: npm run job -- <key>\nJobs:\n" + JOBS.map((j) => `  ${j.key}  ${j.name}`).join("\n")); process.exit(1); }
syncJobRegistry().then(() => runJob(key, "CLI")).then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(0); });
