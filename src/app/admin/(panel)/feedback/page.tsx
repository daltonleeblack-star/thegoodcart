import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/utils";
import { Flash } from "../../_ui";
import { closeMessage, expireFromFeedback, reviewSubmission, setFeedbackStatus } from "./actions";

export default async function AdminFeedback({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const [reports, submissions, messages] = await Promise.all([
    db.dealFeedback.findMany({ where: { status: "NEW", kind: { not: "WORKED" } }, orderBy: { createdAt: "desc" }, take: 100, include: { deal: { select: { id: true, title: true, status: true, retailer: { select: { name: true } } } } } }),
    db.dealSubmission.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.contactMessage.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  return (
    <>
      <div className="admin-top"><div><h1>Feedback & submissions</h1><p className="sub">Shopper reports, submitted deals and contact messages.</p></div></div>
      <Flash sp={await searchParams} />
      <div className="card"><h2>Problem reports ({reports.length})</h2>
        {reports.length === 0 ? <p className="small muted">Nothing to review.</p> : <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Deal</th><th>Report</th><th>When</th><th></th></tr></thead><tbody>
          {reports.map((r) => <tr key={r.id}><td><Link href={`/admin/deals/${r.deal.id}`}>{r.deal.title}</Link><div className="small muted">{r.deal.retailer.name} · {r.deal.status}</div></td><td><span className="status">{r.kind.replace(/_/g, " ")}</span>{r.comment && <div className="small">“{r.comment}”</div>}</td><td>{formatDate(r.createdAt)}</td>
            <td><div className="row">
              {r.deal.status === "PUBLISHED" && <form action={expireFromFeedback}><input type="hidden" name="dealId" value={r.deal.id} /><button className="btn btn-outline btn-sm">Expire deal</button></form>}
              <form action={setFeedbackStatus}><input type="hidden" name="id" value={r.id} /><button className="btn btn-outline btn-sm" name="status" value="REVIEWED">Reviewed</button> <button className="link-btn small" name="status" value="DISMISSED">Dismiss</button></form>
            </div></td></tr>)}</tbody></table></div>}
      </div>
      <div className="card"><h2>Submitted deals ({submissions.length})</h2>
        {submissions.length === 0 ? <p className="small muted">No new submissions.</p> : submissions.map((s) => (
          <div key={s.id} className="mb-2" style={{ borderBottom: "1px solid var(--line-soft)", paddingBottom: 12 }}>
            <strong>{s.retailerName}</strong> {s.code && <code className="code-pill">{s.code}</code>} <span className="small muted">· {formatDate(s.createdAt)}{s.expiresOn ? ` · expires ${s.expiresOn}` : ""}</span>
            <p className="small">{s.description}</p>{s.url && <p className="small"><a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.url}</a></p>}
            <form action={reviewSubmission} className="row"><input type="hidden" name="id" value={s.id} /><button className="btn btn-outline btn-sm" name="decision" value="accept">Convert to draft deal</button><input name="note" className="input" placeholder="Rejection note (internal)" style={{ maxWidth: 260 }} /><button className="link-btn small" name="decision" value="reject">Reject</button></form>
          </div>))}
      </div>
      <div className="card"><h2>Contact messages ({messages.length})</h2>
        {messages.length === 0 ? <p className="small muted">Inbox zero.</p> : messages.map((m) => (
          <div key={m.id} className="mb-2"><strong>{m.name}</strong> <a href={`mailto:${m.email}`}>{m.email}</a> <span className="small muted">· {m.topic ?? "General"} · {formatDate(m.createdAt)}</span><p className="small" style={{ whiteSpace: "pre-wrap" }}>{m.message}</p>
            <form action={closeMessage}><input type="hidden" name="id" value={m.id} /><button className="link-btn small">Mark handled</button></form></div>))}
      </div>
    </>
  );
}
