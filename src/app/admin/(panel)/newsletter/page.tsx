import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { INTERESTS, NEWSLETTERS } from "@/lib/constants";
import { getSetting } from "@/lib/settings";
import { ccIsConnected } from "@/lib/email/constantContact";
import { formatDate } from "@/lib/utils";
import { Flash } from "../../_ui";
import { prepareNow } from "./actions";

export default async function AdminNewsletter({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const [campaigns, subs, pendingSync, allow, connected] = await Promise.all([
    db.newsletterCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    db.subscriber.groupBy({ by: ["status"], _count: true }),
    db.subscriber.count({ where: { status: "ACTIVE", syncStatus: { in: ["PENDING", "ERROR"] } } }),
    getSetting("newsletter.allowScheduling"), ccIsConnected(),
  ]);
  const sc = Object.fromEntries(subs.map((s) => [s.status, s._count]));
  return (
    <>
      <div className="admin-top"><div><h1>Newsletter</h1><p className="sub">Drafts are prepared automatically every week. You approve, edit, schedule or reject. Nothing sends on its own.</p></div><Link className="btn btn-outline btn-sm" href="/admin/newsletter/subscribers">Subscribers</Link></div>
      <Flash sp={await searchParams} />
      {!connected && <div className="notice">Constant Contact isn’t connected yet, so signups are stored here and will sync once you connect it in <Link href="/admin/integrations/constant_contact">Integrations</Link>.</div>}
      <div className="kpis">
        <div className="kpi"><div className="v">{sc.ACTIVE ?? 0}</div><div className="l">Active subscribers</div></div>
        <div className="kpi"><div className="v">{pendingSync}</div><div className="l">Waiting to sync</div></div>
        <div className="kpi"><div className="v">{(sc.UNSUBSCRIBED ?? 0) + (sc.SUPPRESSED ?? 0)}</div><div className="l">Unsubscribed or suppressed</div></div>
        <div className="kpi"><div className="v">{allow === "true" ? "On" : "Off"}</div><div className="l">Scheduling authorization</div></div>
      </div>
      <div className="card mb-2">
        <h2>Prepare a draft now</h2>
        <form action={prepareNow} className="row">
          <select name="type" className="select" style={{ width: "auto" }}>{Object.entries(NEWSLETTERS).map(([k, n]) => <option key={k} value={k}>{n.name}</option>)}</select>
          <select name="segment" className="select" style={{ width: "auto" }} defaultValue=""><option value="">All interests (Category Picks: choose one)</option>{INTERESTS.map((i) => <option key={i}>{i}</option>)}</select>
          <button className="btn btn-primary btn-sm">Prepare draft</button>
        </form>
      </div>
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Campaign</th><th>Subject</th><th>Status</th><th>Prepared</th><th>Opens / clicks</th></tr></thead>
        <tbody>{campaigns.length === 0 ? <tr><td colSpan={5} className="muted">No campaigns yet. The weekly job will prepare the first one, or prepare one above.</td></tr> : campaigns.map((c) => (
          <tr key={c.id}><td><Link href={`/admin/newsletter/${c.id}`}>{c.name}</Link>{c.segment && <div className="small muted">{c.segment}</div>}</td><td className="small">{c.subject}</td><td><span className={`status ${c.status}`}>{c.status.replace("_", " ")}</span></td><td className="small">{formatDate(c.createdAt)}</td><td className="small">{c.sends ? `${c.opens ?? 0} / ${c.clicks ?? 0} of ${c.sends}` : "—"}</td></tr>))}</tbody></table></div>
    </>
  );
}
