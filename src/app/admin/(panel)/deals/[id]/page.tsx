import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { formatDate } from "@/lib/utils";
import { FLAG_LABELS, type QualityFlag } from "@/lib/automation/quality";
import { Flash } from "../../../_ui";
import { DealForm } from "../_form/DealForm";
import { deleteDeal, resolvePendingUpdate, setVerification } from "../actions";

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

export default async function EditDeal({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const deal = await db.deal.findUnique({ where: { id }, include: { retailer: true, integration: true, feedback: { orderBy: { createdAt: "desc" }, take: 10 }, linkChecks: { orderBy: { checkedAt: "desc" }, take: 5 } } });
  if (!deal) notFound();
  const [history, clicks30] = await Promise.all([
    db.activityLog.findMany({ where: { entityType: "Deal", entityId: id }, orderBy: { createdAt: "desc" }, take: 15, include: { actor: { select: { email: true } } } }),
    db.click.count({ where: { dealId: id, isBot: false, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
  ]);
  const flags = parseJson<QualityFlag[]>(deal.flags, []);
  const pending = parseJson<Record<string, { from: unknown; to: unknown }> | null>(deal.pendingUpdate, null);
  const ended = deal.endsAt && deal.endsAt <= new Date();

  return (
    <>
      <div className="admin-top">
        <div><Link href="/admin/deals" className="small">← Deals</Link><h1>{deal.title}</h1>
          <p className="sub">{deal.retailer.name} · <span className={`status ${deal.status}`}>{deal.status.replace("_", " ")}</span> · <span className={`status ${deal.verificationStatus}`}>{deal.verificationStatus}</span> · source {deal.source}{deal.integration ? ` (${deal.integration.name})` : ""}{deal.isDemo ? " · demo data" : ""}</p></div>
        <div className="row"><a className="btn btn-outline btn-sm" href={`/deal/${deal.slug}`} target="_blank">View on site ↗</a><Link className="btn btn-outline btn-sm" href={`/admin/deals/new?retailer=${deal.retailerId}`}>New deal for this store</Link></div>
      </div>
      <Flash sp={sp} />
      {ended && <div className="notice err">This deal ended {formatDate(deal.endsAt!)}. It’s hidden from shoppers and can’t be republished unless you extend the end date.</div>}
      {flags.length > 0 && <div className="notice"><strong>Data-quality flags:</strong> <span className="flags" style={{ display: "inline-flex" }}>{flags.map((f) => <span key={f} className="flag">{FLAG_LABELS[f] ?? f}</span>)}</span></div>}

      <div className="split">
        <div>
          {pending && (
            <div className="card mb-2">
              <h2>Proposed update from {deal.integration?.name ?? "import"}</h2>
              <p className="small muted mb-2">This deal is live, so the import staged its changes instead of applying them.</p>
              <div className="tbl-wrap"><table className="tbl diff"><thead><tr><th>Field</th><th>Current</th><th>Proposed</th></tr></thead>
                <tbody>{Object.entries(pending).map(([k, v]) => <tr key={k}><td>{k}</td><td>{show(v.from)}</td><td>{show(v.to)}</td></tr>)}</tbody></table></div>
              <form action={resolvePendingUpdate} className="form-actions"><input type="hidden" name="id" value={deal.id} />
                <button className="btn btn-primary btn-sm" name="decision" value="apply">Apply changes</button>
                <button className="btn btn-outline btn-sm" name="decision" value="discard">Discard</button></form>
            </div>
          )}
          <DealForm deal={deal} />
        </div>

        <aside className="stack">
          <div className="card">
            <h2>Verification</h2>
            <dl className="dl mb-2"><dt>Status</dt><dd>{deal.verificationStatus}</dd><dt>Checked</dt><dd>{deal.verifiedAt ? `${formatDate(deal.verifiedAt)} by ${deal.verifiedBy}` : "Never"}</dd>{deal.verificationNote && <><dt>Note</dt><dd>{deal.verificationNote}</dd></>}</dl>
            <form action={setVerification}>
              <input type="hidden" name="id" value={deal.id} />
              <div className="field"><select name="result" className="select" defaultValue="VERIFIED"><option value="VERIFIED">I tested it and it works</option><option value="FAILED">I tested it and it failed</option><option value="UNVERIFIED">Clear verification</option></select></div>
              <div className="field"><input name="note" className="input" placeholder="How you tested (cart total, date, region)" /></div>
              <label className="check mb-2"><input type="checkbox" name="confirm" /> <span>I personally applied this offer at checkout today. Required to mark verified.</span></label>
              <button className="btn btn-outline btn-sm">Save verification</button>
            </form>
          </div>
          <div className="card">
            <h2>Performance</h2>
            <dl className="dl"><dt>Clicks (30d)</dt><dd>{clicks30}</dd><dt>All clicks</dt><dd>{deal.clickCount}</dd><dt>Code copies</dt><dd>{deal.copyCount}</dd><dt>Worked</dt><dd>{deal.workedYes} yes · {deal.workedNo} no</dd><dt>Expired reports</dt><dd>{deal.expiredReports}</dd><dt>Score</dt><dd>{deal.score.toFixed(1)}</dd></dl>
          </div>
          {deal.feedback.length > 0 && <div className="card"><h2>Shopper feedback</h2><ul className="small stack" style={{ listStyle: "none", padding: 0 }}>{deal.feedback.map((f) => <li key={f.id}><span className="status">{f.kind.replace(/_/g, " ")}</span> {formatDate(f.createdAt)}{f.comment ? ` · “${f.comment}”` : ""}</li>)}</ul></div>}
          {deal.linkChecks.length > 0 && <div className="card"><h2>Link checks</h2><ul className="small" style={{ listStyle: "none", padding: 0 }}>{deal.linkChecks.map((l) => <li key={l.id}>{l.ok ? "✓" : "✕"} {l.statusCode ?? l.error} · {l.finalHost ?? ""} · {formatDate(l.checkedAt)}</li>)}</ul></div>}
          <div className="card"><h2>History</h2><ul className="small" style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>{history.length ? history.map((h) => <li key={h.id}>{formatDate(h.createdAt)} · {h.actor?.email ?? "System"}: {h.summary}</li>) : <li className="muted">No changes logged yet.</li>}</ul></div>
          {deal.rawData && <details className="card"><summary>Original import payload</summary><pre className="log">{deal.rawData.slice(0, 4000)}</pre></details>}
          <div className="card">
            <h2>Delete</h2>
            <p className="small muted mb-1">Prefer archiving. Deleting removes the deal and its click history link; the before-state is kept in the activity log.</p>
            <form action={deleteDeal} className="row"><input type="hidden" name="id" value={deal.id} /><input name="confirm" className="input" placeholder="Type DELETE" style={{ maxWidth: 150 }} /><button className="btn btn-danger btn-sm">Delete</button></form>
          </div>
        </aside>
      </div>
    </>
  );
}
