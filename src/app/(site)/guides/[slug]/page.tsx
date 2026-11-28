import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { activeDealWhere, dealCardInclude } from "@/lib/deals";
import { ARTICLE_TYPES } from "@/lib/constants";
import { renderMarkdown } from "@/lib/markdown";
import { formatDate, siteUrl } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DealGrid } from "@/components/DealCard";
import { SectionHead } from "@/components/SectionHead";
import { RetailerTile, ArticleCard, ArticleThumb } from "@/components/Tiles";
import { NewsletterInline } from "@/components/NewsletterBlock";
import { ShareButton } from "@/components/ShareButton";
import { Tracker } from "@/components/Tracker";
import { JsonLd } from "@/components/JsonLd";

type Params = { slug: string };
const load = (slug: string) => db.article.findFirst({ where: { slug, status: "PUBLISHED" }, include: { category: true, retailers: { include: { retailer: { include: { _count: { select: { deals: { where: activeDealWhere() } } } } } } } } });

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return {};
  return withSeo({ title: a.seoTitle ?? a.title, description: a.seoDescription ?? a.excerpt ?? undefined, alternates: { canonical: `/guides/${a.slug}` }, robots: a.noindex ? { index: false } : undefined, openGraph: { type: "article", title: a.title, images: a.heroImageUrl ? [a.heroImageUrl] : undefined } });
}

export default async function GuidePage({ params }: { params: Promise<Params> }) {
  const a = await load((await params).slug);
  if (!a) notFound();
  const retailerIds = a.retailers.map((r) => r.retailerId);
  const [deals, more] = await Promise.all([
    db.deal.findMany({ where: { AND: [activeDealWhere(), { OR: [{ retailerId: { in: retailerIds } }, ...(a.categoryId ? [{ categoryId: a.categoryId }] : []), ...(a.seasonalTag ? [{ seasonalTag: a.seasonalTag }] : [])] }] }, include: dealCardInclude, orderBy: { score: "desc" }, take: 8 }),
    db.article.findMany({ where: { status: "PUBLISHED", id: { not: a.id } }, orderBy: { publishedAt: "desc" }, take: 3 }),
  ]);
  return (
    <>
      <Tracker pageType="guide" entityId={a.id} />
      <article>
        <header className="page-head"><div className="container" style={{ maxWidth: 860 }}>
          <Breadcrumbs items={[{ name: "Guides", href: "/guides" }, { name: a.title, href: `/guides/${a.slug}` }]} />
          <span className="eyebrow">{ARTICLE_TYPES[a.type]}{a.category ? ` · ${a.category.name}` : ""}</span>
          <h1>{a.title}</h1>
          {a.excerpt && <p className="lede mt-2">{a.excerpt}</p>}
          <p className="small muted">By {a.author} · {formatDate(a.publishedAt ?? a.updatedAt)}{a.updatedAt > (a.publishedAt ?? a.updatedAt) ? ` · Updated ${formatDate(a.updatedAt)}` : ""}</p>
        </div></header>
        <div className="container section-tight" style={{ maxWidth: 860 }}>
          <div style={{ aspectRatio: "16/8", borderRadius: 18, overflow: "hidden" }} className="mb-3"><ArticleThumb title={a.title} imageUrl={a.heroImageUrl} alt={a.heroImageAlt} /></div>
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body) }} />
          <p className="xs muted mt-3">Prices and offers change often. Deals shown below are live right now and come down automatically when they end. We may earn a commission from links on this page.</p>
          <div className="mt-2"><ShareButton title={a.title} url={siteUrl(`/guides/${a.slug}`)} /></div>
        </div>
      </article>
      {deals.length > 0 && <section className="section-tight band"><div className="container"><SectionHead title="Deals from this guide" subtitle="Live offers related to what you just read." /><DealGrid deals={deals} source={`guide:${a.slug}`} /></div></section>}
      {a.retailers.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Stores in this guide" /><div className="grid grid-4">{a.retailers.map((r) => <RetailerTile key={r.retailerId} r={r.retailer} />)}</div></div></section>}
      <section className="section-tight"><div className="container" style={{ maxWidth: 860 }}><NewsletterInline source={`guide:${a.slug}`} title="Get guides like this in The Weekly Cart" interests={a.category?.interestTag ? [a.category.interestTag] : []} /></div></section>
      {more.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Keep reading" href="/guides" /><div className="grid grid-3">{more.map((m) => <ArticleCard key={m.id} a={m} />)}</div></div></section>}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.excerpt, datePublished: a.publishedAt?.toISOString(), dateModified: a.updatedAt.toISOString(), author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: "The Good Cart", logo: { "@type": "ImageObject", url: siteUrl("/brand/app-icon.png") } }, mainEntityOfPage: siteUrl(`/guides/${a.slug}`) }} />
    </>
  );
}
