import { PageBanner } from "@/components/Picture";
import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { activeDealWhere, dealCardInclude } from "@/lib/deals";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DealGrid } from "@/components/DealCard";
import { ArticleCard } from "@/components/Tiles";
import { SectionHead } from "@/components/SectionHead";
import { NewsletterBlock } from "@/components/NewsletterBlock";
import { Tracker } from "@/components/Tracker";

type Params = { slug: string };
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const e = await db.seasonalEvent.findUnique({ where: { slug: (await params).slug } });
  if (!e) return {};
  return withSeo({ title: e.seoTitle ?? `${e.name} Deals & Promo Codes`, description: e.seoDescription ?? e.intro ?? undefined, alternates: { canonical: `/seasonal/${e.slug}` } });
}

export default async function SeasonalPage({ params }: { params: Promise<Params> }) {
  const e = await db.seasonalEvent.findUnique({ where: { slug: (await params).slug } });
  if (!e || !e.isActive) notFound();
  const [deals, guides] = await Promise.all([
    db.deal.findMany({ where: { AND: [activeDealWhere(), { seasonalTag: e.slug }] }, include: dealCardInclude, orderBy: [{ isFeatured: "desc" }, { score: "desc" }], take: 48 }),
    db.article.findMany({ where: { status: "PUBLISHED", seasonalTag: e.slug }, take: 3 }),
  ]);
  return (
    <>
      <Tracker pageType="seasonal" entityId={e.id} />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Seasonal", href: "/seasonal" }, { name: e.name, href: `/seasonal/${e.slug}` }]} />
        <span className="eyebrow">Seasonal savings</span>
        <h1>{e.name}</h1>
        {e.intro && <p className="lede mt-2">{e.intro}</p>}
        <PageBanner src={e.bannerUrl} alt={e.bannerAlt} />
      </div></header>
      <section className="section-tight"><div className="container"><DealGrid deals={deals} source={`seasonal:${e.slug}`} empty="Offers for this event will appear here as retailers announce them." /></div></section>
      {guides.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Guides" /><div className="grid grid-3">{guides.map((a) => <ArticleCard key={a.id} a={a} />)}</div></div></section>}
      <section className="section-tight"><div className="container"><NewsletterBlock source={`seasonal:${e.slug}`} title="Get Seasonal Savings alerts" /></div></section>
    </>
  );
}
