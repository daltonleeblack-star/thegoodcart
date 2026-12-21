import Link from "next/link";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { syncJobRegistry } from "@/lib/automation/engine";
import { Flash } from "../../_ui";
import { jobControl } from "./actions";

const every = (m: number) => (m % 1440 === 0 ? `every ${m / 1440 === 1 ? "day" : m / 1440 === 7 ? "week" : `${m / 1440} days`}` : m % 60 === 0 ? `every ${m / 60}h` : `every ${m} min`);
const when = (d: Date | null) => (d ? d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

// "Run now" executes the job inside this page's server action; give it the same time budget as the cron route
// so a slow network (e.g. Awin backing off) can finish and save its log instead of being cut off mid-run.
export const maxDuration = 300;

export default async function AdminAutomation({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  await syncJobRegistry();
  const [jobs, lastWorker] = await Promise.all([db.automationJob.findMany({ orderBy: { name: "asc" } }), db.jobRun.findFirst({ where: { triggeredBy: { in: ["SCHEDULER", "CRON"] } }, orderBy: { startedAt: "desc" } })]);
  const manage = can(user.role, "automation:manage");
  const stale = !lastWorker || Date.now() - lastWorker.startedAt.getTime() > 3 * 3_600_000;
  return (
    <>
      <div className="admin-top"><div><h1>Automation</h1><p className="sub">Scheduled jobs keep deals fresh. Each run is logged; failures raise alerts and back off automatically.</p></div></div>
      <Flash sp={await searchParams} />
      {stale && <div className="notice">The scheduler hasn’t run recently{lastWorker ? ` (last ${when(lastWorker.startedAt)})` : ""}. Start the worker (<code>npm run worker</code>) or point a cron at <code>/api/cron</code>. See docs/DEPLOYMENT.md.</div>}
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Job</th><th>Schedule</th><th>Last run</th><th>Next run</th><th>Status</th>{manage && <th></th>}</tr></thead>
        <tbody>{jobs.map((j) => (
          <tr key={j.id}><td><Link href={`/admin/automation/${j.key}`}>{j.name}</Link><div className="small muted" style={{ maxWidth: 420 }}>{j.description}</div></td><td className="small">{every(j.intervalMinutes)}</td><td className="small">{when(j.lastRunAt)}{j.lastDurationMs !== null ? ` · ${(j.lastDurationMs / 1000).toFixed(1)}s` : ""}</td><td className="small">{j.isPaused ? "Paused" : when(j.nextRunAt)}</td>
            <td>{j.lastStatus ? <span className={`status ${j.lastStatus}`}>{j.lastStatus}</span> : <span className="muted small">Never run</span>}{j.consecutiveFailures > 0 && <div className="small" style={{ color: "var(--alert)" }}>{j.consecutiveFailures} failures in a row</div>}</td>
            {manage && <td><form action={jobControl} className="row" style={{ flexWrap: "nowrap" }}><input type="hidden" name="key" value={j.key} /><button className="btn btn-outline btn-sm" name="op" value="run">Run now</button><button className="link-btn small" name="op" value={j.isPaused ? "resume" : "pause"}>{j.isPaused ? "Resume" : "Pause"}</button></form></td>}</tr>))}</tbody></table></div>
    </>
  );
}
