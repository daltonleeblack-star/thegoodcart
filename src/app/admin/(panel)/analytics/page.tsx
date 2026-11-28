import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { activeDealWhere } from "@/lib/deals";

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "—");

function Bars({ rows }: { rows: { label: string; value: number; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="small muted">No data yet.</p>;
  return <div style={{ display: "grid", gap: 8 }}>{rows.map((r) => <div key={r.label}><div className="row small" style={{ justifyContent: "space-between" }}>{r.href ? <Link href={r.href}>{r.label}</Link> : <span>{r.label}</span>}<strong>{r.value}</strong></div><div className="bar"><span style={{ width: `${(r.value / max) * 100}%` }} /></div></div>)}</div>;
}

export default async function Analytics({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("analytics:read");
  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const since = new Date(Date.now() - days * 86_400_000);
  const human = { createdAt: { gte: since }, isBot: false };
  const [views, bySource, topPages, clicks, byRetailer, byNetwork, byDeal, dealViews, bots, searches, zero, lowEng, campaigns, daily] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({ by: ["source"], where: { createdAt: { gte: since } }, _count: true, orderBy: { _count: { source: "desc" } } }),
    db.pageView.groupBy({ by: ["path"], where: { createdAt: { gte: since } }, _count: true, orderBy: { _count: { path: "desc" } }, take: 12 }),
    db.click.count({ where: human }),
    db.click.groupBy({ by: ["retailerId"], where: human, _count: true, orderBy: { _count: { retailerId: "desc" } }, take: 10 }),
    db.click.groupBy({ by: ["integrationId"], where: human, _count: true, orderBy: { _count: { integrationId: "desc" } } }),
    db.click.groupBy({ by: ["dealId"], where: { ...human, dealId: { not: null } }, _count: true, orderBy: { _count: { dealId: "desc" } }, take: 10 }),
    db.pageView.count({ where: { createdAt: { gte: since }, pageType: "deal" } }),
    db.click.count({ where: { createdAt: { gte: since }, isBot: true } }),
    db.searchQuery.count({ where: { createdAt: { gte: since } } }),
    db.searchQuery.groupBy({ by: ["query"], where: { createdAt: { gte: since }, resultsCount: 0 }, _count: true, orderBy: { _count: { query: "desc" } }, take: 10 }),
    db.deal.findMany({ where: { AND: [activeDealWhere(), { createdAt: { lte: new Date(Date.now() - 7 * 86_400_000) } }, { clickCount: 0 }, { copyCount: 0 }] }, select: { id: true, title: true, retailer: { select: { name: true } } }, take: 12, orderBy: { createdAt: "asc" } }),
    db.newsletterCampaign.findMany({ where: { sends: { not: null } }, orderBy: { sentAt: "desc" }, take: 6 }),
    db.$queryRawUnsafe<{ d: string; n: bigint | number }[]>(`SELECT strftime('%Y-%m-%d', createdAt / 1000, 'unixepoch') AS d, COUNT(*) AS n FROM PageView WHERE createdAt >= ? GROUP BY d ORDER BY d`, since.getTime()).catch(() => []),
  ]);
  const [retailers, integrations, deals] = await Promise.all([
    db.retailer.findMany({ where: { id: { in: byRetailer.map((r) => r.retailerId) } }, select: { id: true, name: true } }),
    db.integration.findMany({ select: { id: true, name: true } }),
    db.deal.findMany({ where: { id: { in: byDeal.map((d) => d.dealId!) } }, select: { id: true, title: true } }),
  ]);
  const name = (list: { id: string; name?: string; title?: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? list.find((x) => x.id === id)?.title ?? "Untracked / direct";
  const maxDay = Math.max(1, ...daily.map((x) => Number(x.n)));
  return (
    <>
      <div className="admin-top"><div><h1>Analytics</h1><p className="sub">First-party data only. Page views and visitor IDs are recorded only with analytics consent; bot clicks are excluded.</p></div>
        <div className="tabs mb-0">{[7, 30, 90].map((d) => <Link key={d} className={`chip ${d === days ? "is-active" : ""}`} href={`/admin/analytics?days=${d}`}>{d} days</Link>)}</div></div>
      <div className="kpis">
        <div className="kpi"><div className="v">{views}</div><div className="l">Page views</div></div>
        <div className="kpi"><div className="v">{clicks}</div><div className="l">Affiliate clicks</div></div>
        <div className="kpi"><div className="v">{pct(clicks, views)}</div><div className="l">Clicks per page view</div></div>
        <div className="kpi"><div className="v">{pct(byDeal.reduce((a, b) => a + b._count, 0), dealViews)}</div><div className="l">Deal page click-through</div></div>
        <div className="kpi"><div className="v">{searches}</div><div className="l">Searches</div></div>
        <div className="kpi"><div className="v">{bots}</div><div className="l">Bot clicks filtered</div></div>
      </div>
      <div className="card mb-2"><h2>Daily page views</h2>{daily.length ? <div className="mini-chart" aria-label="Daily page views">{daily.map((x) => <span key={x.d} title={`${x.d}: ${x.n}`} style={{ height: `${(Number(x.n) / maxDay) * 100}%` }} />)}</div> : <p className="small muted">No page views recorded yet.</p>}</div>
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <div className="card"><h2>Traffic sources</h2><Bars rows={bySource.map((s) => ({ label: s.source ?? "unknown", value: s._count }))} /></div>
        <div className="card"><h2>Top pages</h2><Bars rows={topPages.map((p) => ({ label: p.path, value: p._count }))} /></div>
        <div className="card"><h2>Clicks by retailer</h2><Bars rows={byRetailer.map((r) => ({ label: name(retailers, r.retailerId), value: r._count, href: `/admin/retailers/${r.retailerId}` }))} /></div>
        <div className="card"><h2>Clicks by network</h2><Bars rows={byNetwork.map((r) => ({ label: name(integrations, r.integrationId), value: r._count }))} /></div>
        <div className="card"><h2>Most-clicked deals</h2><Bars rows={byDeal.map((r) => ({ label: name(deals, r.dealId), value: r._count, href: `/admin/deals/${r.dealId}` }))} /></div>
        <div className="card"><h2>Searches with no results</h2>{zero.length ? <ol className="small">{zero.map((z) => <li key={z.query}>{z.query} ({z._count})</li>)}</ol> : <p className="small muted">None. Nice.</p>}</div>
        <div className="card"><h2>Low-engagement deals</h2><p className="small muted mb-1">Live for 7+ days with no clicks or copies.</p>{lowEng.length ? <ul className="small" style={{ paddingLeft: 18 }}>{lowEng.map((d) => <li key={d.id}><Link href={`/admin/deals/${d.id}`}>{d.retailer.name}: {d.title}</Link></li>)}</ul> : <p className="small muted">None.</p>}</div>
        <div className="card"><h2>Email</h2>{campaigns.length ? <table className="tbl"><thead><tr><th>Campaign</th><th>Open rate</th><th>Click rate</th></tr></thead><tbody>{campaigns.map((c) => <tr key={c.id}><td className="small">{c.name}</td><td>{pct(c.opens ?? 0, c.sends ?? 0)}</td><td>{pct(c.clicks ?? 0, c.sends ?? 0)}</td></tr>)}</tbody></table> : <p className="small muted">Results appear after a campaign is sent through Constant Contact.</p>}</div>
      </div>
      <p className="small muted mt-2">Revenue lives in <Link href="/admin/commissions">Commissions</Link>, from network reports only.</p>
    </>
  );
}
