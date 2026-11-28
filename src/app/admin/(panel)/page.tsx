import Link from "next/link";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";
import { formatDate, formatMoney } from "@/lib/utils";
import { requireStaff } from "@/lib/auth";

export default async function Dashboard() {
  await requireStaff();
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 86_400_000);
  const [active, pending, endingSoon, demo, clicks7, views7, subs, subsPending, alerts, integrations, jobs, commissions, campaigns] = await Promise.all([
    db.deal.count({ where: activeDealWhere(now) }),
    db.deal.count({ where: { status: "PENDING_REVIEW" } }),
    db.deal.count({ where: { AND: [activeDealWhere(now), { endsAt: { lte: new Date(now.getTime() + 72 * 3_600_000) } }] } }),
    db.deal.count({ where: { isDemo: true } }),
    db.click.count({ where: { createdAt: { gte: d7 }, isBot: false } }),
    db.pageView.count({ where: { createdAt: { gte: d7 } } }),
    db.subscriber.count({ where: { status: "ACTIVE" } }),
    db.subscriber.count({ where: { status: "ACTIVE", syncStatus: { in: ["PENDING", "ERROR"] } } }),
    db.alert.findMany({ where: { resolvedAt: null }, orderBy: [{ severity: "asc" }, { createdAt: "desc" }], take: 6 }),
    db.integration.findMany({ orderBy: { kind: "asc" } }),
    db.automationJob.findMany({ orderBy: { name: "asc" } }),
    db.commissionRecord.groupBy({ by: ["status"], _sum: { commissionCents: true } }),
    db.newsletterCampaign.findMany({ where: { status: { in: ["PENDING_APPROVAL", "APPROVED", "SCHEDULED"] } }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  const comm = Object.fromEntries(commissions.map((c) => [c.status, c._sum.commissionCents ?? 0]));
  return (
    <>
      <div className="admin-top"><div><h1>Good {now.getHours() < 12 ? "morning" : now.getHours() < 18 ? "afternoon" : "evening"}</h1><p className="sub">Here&apos;s what needs you today. Everything else is running on its own.</p></div>
        <div className="row"><Link className="btn btn-primary btn-sm" href="/admin/deals/new">Add deal</Link><Link className="btn btn-outline btn-sm" href="/admin/deals?status=PENDING_REVIEW">Review queue ({pending})</Link></div></div>
      {demo > 0 && <div className="notice">{demo} demo deals are live so you can preview the site. Remove them in <Link href="/admin/settings">Settings → Demo data</Link> before launch.</div>}
      <div className="kpis">
        <div className="kpi"><div className="v">{active}</div><div className="l">Active deals</div></div>
        <div className="kpi"><div className="v">{pending}</div><div className="l">Awaiting review</div></div>
        <div className="kpi"><div className="v">{endingSoon}</div><div className="l">Ending within 72h</div></div>
        <div className="kpi"><div className="v">{clicks7}</div><div className="l">Affiliate clicks (7 days)</div></div>
        <div className="kpi"><div className="v">{views7}</div><div className="l">Page views (7 days)</div></div>
        <div className="kpi"><div className="v">{subs}</div><div className="l">Active subscribers{subsPending ? ` · ${subsPending} not yet synced` : ""}</div></div>
      </div>
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <div className="card">
          <div className="row between"><h2 className="mb-0">Needs attention</h2><Link href="/admin/alerts" className="small">All alerts</Link></div>
          {alerts.length ? alerts.map((a) => <div key={a.id} className="list-row"><span className={`status ${a.severity}`}>{a.severity}</span><div className="grow small">{a.message}<div className="xs muted">{formatDate(a.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div></div></div>) : <p className="small muted mt-2">Nothing needs you right now.</p>}
        </div>
        <div className="card">
          <h2>Revenue (reported by networks)</h2>
          <ul className="info-list">
            <li><span>Estimated</span><span>{formatMoney(comm.ESTIMATED ?? 0)}</span></li>
            <li><span>Pending</span><span>{formatMoney(comm.PENDING ?? 0)}</span></li>
            <li><span>Approved</span><span>{formatMoney(comm.APPROVED ?? 0)}</span></li>
            <li><span>Paid</span><span>{formatMoney(comm.PAID ?? 0)}</span></li>
          </ul>
          <p className="xs muted mt-1 mb-0">Only figures imported from networks or uploaded reports appear here. Nothing is projected or invented.</p>
        </div>
        <div className="card">
          <div className="row between"><h2 className="mb-0">Integrations</h2><Link href="/admin/integrations" className="small">Manage</Link></div>
          {integrations.map((i) => <div key={i.id} className="list-row"><div className="grow">{i.name}<div className="xs muted">{i.lastImportAt ? `Last import ${formatDate(i.lastImportAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : i.kind === "EMAIL" ? "Email platform" : "No imports yet"}</div></div><span className={`status ${i.status}`}>{i.status.replace("_", " ")}</span></div>)}
        </div>
        <div className="card">
          <div className="row between"><h2 className="mb-0">Automation</h2><Link href="/admin/automation" className="small">Manage</Link></div>
          {jobs.map((j) => <div key={j.id} className="list-row"><div className="grow">{j.name}<div className="xs muted">{j.isPaused ? "Paused" : j.nextRunAt ? `Next ${formatDate(j.nextRunAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}</div></div><span className={`status ${j.lastStatus ?? ""}`}>{j.isPaused ? "PAUSED" : j.lastStatus ?? "NOT RUN"}</span></div>)}
        </div>
        <div className="card">
          <div className="row between"><h2 className="mb-0">Newsletters awaiting you</h2><Link href="/admin/newsletter" className="small">Newsletter</Link></div>
          {campaigns.length ? campaigns.map((c) => <div key={c.id} className="list-row"><Link className="grow" href={`/admin/newsletter/${c.id}`}>{c.name}</Link><span className={`status ${c.status}`}>{c.status.replace("_", " ")}</span></div>) : <p className="small muted mt-2">No drafts waiting. The Weekly Cart is prepared automatically each week.</p>}
        </div>
      </div>
    </>
  );
}
