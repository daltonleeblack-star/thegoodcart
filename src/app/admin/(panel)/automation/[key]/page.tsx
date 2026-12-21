import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { Flash, Text } from "../../../_ui";
import { jobControl, saveJobConfig } from "../actions";

// "Run now" executes the job inside this page's server action; give it the same time budget as the cron route
// so a slow network (e.g. Awin backing off) can finish and save its log instead of being cut off mid-run.
export const maxDuration = 300;

export default async function JobPage({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const job = await db.automationJob.findUnique({ where: { key }, include: { runs: { orderBy: { startedAt: "desc" }, take: 25 } } });
  if (!job) notFound();
  const manage = can(user.role, "automation:manage");
  const locked = job.lockedUntil && job.lockedUntil > new Date();
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/automation" className="small">← Automation</Link><h1>{job.name}</h1><p className="sub">{job.description}</p></div>
        {manage && <form action={jobControl} className="row"><input type="hidden" name="key" value={key} /><input type="hidden" name="back" value={`/admin/automation/${key}`} /><button className="btn btn-primary btn-sm" name="op" value="run">Run now</button><button className="btn btn-outline btn-sm" name="op" value={job.isPaused ? "resume" : "pause"}>{job.isPaused ? "Resume" : "Pause"}</button>{locked && <button className="btn btn-outline btn-sm" name="op" value="unlock">Clear lock</button>}</form>}</div>
      <Flash sp={sp} />
      <div className="split">
        <div className="stack">{job.runs.length === 0 ? <div className="card"><p className="muted small">No runs yet.</p></div> : job.runs.map((r) => (
          <details key={r.id} className="card" open={r === job.runs[0]}>
            <summary><span className={`status ${r.status}`}>{r.status}</span> {r.startedAt.toLocaleString()} · {r.triggeredBy.startsWith("MANUAL") ? "manual" : r.triggeredBy.toLowerCase()}{r.finishedAt ? ` · ${((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000).toFixed(1)}s` : ""}</summary>
            {r.error && <p className="small mt-1" style={{ color: "var(--alert)" }}>{r.error}</p>}
            {r.stats !== "{}" && <pre className="log mt-1">{JSON.stringify(parseJson(r.stats, {}), null, 2)}</pre>}
            <pre className="log mt-1">{parseJson<string[]>(r.log, []).join("\n") || "(no log lines)"}</pre>
          </details>))}</div>
        {manage && <aside className="card"><h2>Schedule & config</h2>
          <form action={saveJobConfig}><input type="hidden" name="key" value={key} />
            <Text name="intervalMinutes" label="Run every (minutes)" type="number" value={job.intervalMinutes} />
            <div className="field"><label className="label" htmlFor="cfg">Config (JSON)</label><textarea id="cfg" name="config" className="textarea" rows={6} defaultValue={job.config} style={{ fontFamily: "var(--font-mono)", fontSize: ".8rem" }} />
              {key === "newsletter-prepare" && <div className="hint">e.g. {`{"types": ["WEEKLY_CART", "FRESH_FINDS"]}`}</div>}</div>
            <button className="btn btn-outline btn-sm">Save</button>
          </form></aside>}
      </div>
    </>
  );
}
