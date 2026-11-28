import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { db } from "@/lib/db";
import { activeDealWhere, dealCardInclude } from "@/lib/deals";
import { DealGrid } from "@/components/DealCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Tracker } from "@/components/Tracker";
import { RetailerTile } from "@/components/Tiles";
import { SectionHead } from "@/components/SectionHead";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Trending Deals & Popular Promo Codes", description: "The offers and stores Good Cart shoppers are using most this week.", alternates: { canonical: "/trending" } }); }

export default async function TrendingPage() {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const clicks = await db.click.groupBy({ by: ["dealId"], where: { createdAt: { gte: since }, isBot: false, dealId: { not: null } }, _count: true, orderBy: { _count: { dealId: "desc" } }, take: 24 });
  const ids = clicks.map((c) => c.dealId!) ;
  const hot = ids.length ? await db.deal.findMany({ where: { AND: [activeDealWhere(), { id: { in: ids } }] }, include: dealCardInclude }) : [];
  const ranked = ids.map((id) => hot.find((d) => d.id === id)).filter(Boolean) as typeof hot;
  const fill = ranked.length < 12 ? await db.deal.findMany({ where: { AND: [activeDealWhere(), { id: { notIn: ids } }] }, include: dealCardInclude, orderBy: [{ copyCount: "desc" }, { clickCount: "desc" }, { score: "desc" }], take: 12 - ranked.length }) : [];
  const stores = await db.retailer.findMany({ where: { isActive: true, deals: { some: activeDealWhere() } }, orderBy: { popularity: "desc" }, take: 8, include: { _count: { select: { deals: { where: activeDealWhere() } } } } });
  return (
    <>
      <Tracker pageType="trending" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Trending", href: "/trending" }]} />
        <span className="eyebrow">Trending now</span>
        <h1>What shoppers are using this week</h1>
        <p className="lede mt-2">Ranked by real clicks and code copies over the last seven days.</p>
      </div></header>
      <section className="section-tight"><div className="container"><DealGrid deals={[...ranked, ...fill]} source="trending" /></div></section>
      <section className="section-tight"><div className="container"><SectionHead title="Trending stores" href="/retailers" /><div className="grid grid-4">{stores.map((r) => <RetailerTile key={r.id} r={r} />)}</div></div></section>
    </>
  );
}
