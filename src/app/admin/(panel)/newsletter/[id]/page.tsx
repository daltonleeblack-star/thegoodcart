import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { getSetting } from "@/lib/settings";
import { activeDealWhere } from "@/lib/deals";
import { formatDate } from "@/lib/utils";
import { Area, Text } from "../../../_ui";
import { decide, pushDraft, refreshStats, saveCampaign, schedule } from "../actions";

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = await db.newsletterCampaign.findUnique({ where: { id } });
  if (!c) notFound();
  const ids = parseJson<string[]>(c.dealIds, []);
  const [deals, allow] = await Promise.all([db.deal.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, title: true, endsAt: true, status: true, startsAt: true, retailer: { select: { name: true, isActive: true } } } }), getSetting("newsletter.allowScheduling")]);
  const live = new Set((await db.deal.findMany({ where: { AND: [activeDealWhere(), { id: { in: ids } }] }, select: { id: true } })).map((d) => d.id));
  const ordered = ids.map((i) => deals.find((d) => d.id === i)).filter(Boolean) as typeof deals;
  const approver = can(user.role, "newsletter:approve");
  const locked = ["SENT", "SCHEDULED"].includes(c.status);
  const Hidden = () => <input type="hidden" name="id" value={c.id} />;
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/newsletter" className="small">← Newsletter</Link><h1>{c.name}</h1><p className="sub"><span className={`status ${c.status}`}>{c.status.replace("_", " ")}</span> · prepared by {c.preparedBy === "SYSTEM" ? "automation" : "an editor"} {formatDate(c.createdAt)}{c.approvedAt ? ` · approved ${formatDate(c.approvedAt)}` : ""}{c.scheduledFor ? ` · scheduled ${c.scheduledFor.toLocaleString()}` : ""}</p></div></div>
      {sp.msg && <div className="notice ok" role="status">{sp.msg}</div>}
      {sp.error && <div className="notice err" role="alert">{sp.error}</div>}
      {ordered.some((d) => !live.has(d.id)) && <div className="notice err">Some deals in this email are no longer live. Remove them before approving.</div>}
      <div className="split">
        <div className="stack">
          <div className="card"><h2>Preview</h2><iframe className="preview-frame" title="Email preview" srcDoc={c.html ?? ""} sandbox="" /></div>
        </div>
        <aside className="stack">
          {!locked && <div className="card"><h2>Edit</h2>
            <form action={saveCampaign}><Hidden />
              <Text name="subject" label="Subject" value={c.subject} />
              <Text name="preheader" label="Preheader" value={c.preheader} />
              <Area name="intro" label="Intro" value={c.intro} rows={4} />
              <Area name="deals" label="Deals, in order (slugs)" value={ordered.map((d) => d.slug).join("\n")} rows={8} />
              <ul className="small mb-2" style={{ paddingLeft: 18 }}>{ordered.map((d) => <li key={d.id} style={{ color: live.has(d.id) ? undefined : "var(--alert)" }}>{d.retailer.name}: {d.title}{d.endsAt ? ` (ends ${formatDate(d.endsAt)})` : ""}{live.has(d.id) ? "" : " · not live"}</li>)}</ul>
              <button className="btn btn-outline btn-sm">Save & re-render</button>
            </form></div>}
          {approver && !locked && <div className="card"><h2>Approve</h2>
            <form action={decide}><Hidden />
              <div className="row mb-1"><button className="btn btn-primary btn-sm" name="decision" value="approve" disabled={c.status === "APPROVED"}>{c.status === "APPROVED" ? "Approved" : "Approve"}</button></div>
              <div className="row"><input name="reason" className="input" placeholder="Reason (if rejecting)" style={{ maxWidth: 200 }} /><button className="link-btn small" name="decision" value="reject">Reject</button></div>
            </form></div>}
          {approver && c.status === "APPROVED" && <div className="card"><h2>MailerLite</h2>
            {c.espCampaignId ? <p className="small mb-2">Draft created in MailerLite (campaign {c.espCampaignId}). Review it there, and on the free plan build the body in MailerLite’s editor using the preview on this page.</p> : <form action={pushDraft} className="mb-2"><Hidden /><button className="btn btn-outline btn-sm">Create draft in MailerLite</button><p className="hint">Creates a draft only. Nothing is scheduled or sent.</p></form>}
            {c.espCampaignId && (allow === "true" ? (
              <form action={schedule}><Hidden /><Text name="when" label="Send at" type="datetime-local" /><label className="check mb-2"><input type="checkbox" name="confirm" /> <span>I understand this schedules a real email to the list.</span></label><button className="btn btn-primary btn-sm">Schedule send</button></form>
            ) : <p className="small muted">Scheduling from here is turned off. The owner can allow it in Settings → Email sending, or you can send from MailerLite directly.</p>)}
          </div>}
          {c.espCampaignId && <div className="card"><h2>Results</h2><p className="small mb-1">{c.sends ? `${c.sends} sent · ${c.opens ?? 0} opens · ${c.clicks ?? 0} clicks · ${c.unsubscribes ?? 0} unsubscribes` : "No results yet."}{c.metricsAt ? ` (as of ${formatDate(c.metricsAt)})` : ""}</p><form action={refreshStats}><Hidden /><button className="link-btn small">Refresh from MailerLite</button></form></div>}
          {c.rejectedReason && <div className="card"><h2>Rejected</h2><p className="small">{c.rejectedReason}</p></div>}
        </aside>
      </div>
    </>
  );
}
