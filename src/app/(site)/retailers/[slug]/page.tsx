import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { activeDealWhere, dealCardInclude } from "@/lib/deals";
import { formatDate, siteUrl } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DealCard, DealGrid } from "@/components/DealCard";
import { RetailerLogo } from "@/components/RetailerLogo";
import { SaveButton } from "@/components/SaveButton";
import { SectionHead } from "@/components/SectionHead";
import { RetailerTile, ArticleCard } from "@/components/Tiles";
import { NewsletterInline } from "@/components/NewsletterBlock";
import { Tracker } from "@/components/Tracker";
import { JsonLd } from "@/components/JsonLd";

type Params = { slug: string };
const load = (slug: string) => db.retailer.findFirst({ where: { slug, isActive: true }, include: { categories: { include: { category: true } } } });

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return {};
  const month = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const count = await db.deal.count({ where: { AND: [activeDealWhere(), { retailerId: r.id }] } });
  return withSeo({
    title: r.seoTitle ?? `${r.name} Promo Codes & Deals for ${month}`,
    description: r.seoDescription ?? `${count} current ${r.name} promo codes, sales and offers, checked and updated. ${r.description?.slice(0, 90) ?? ""}`.slice(0, 160),
    alternates: { canonical: `/retailers/${r.slug}` },
    robots: count === 0 && !r.description ? { index: false, follow: true } : undefined, // avoid thin pages
  });
}

export default async function RetailerPage({ params }: { params: Promise<Params> }) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const base = activeDealWhere();
  const catIds = r.categories.map((c) => c.categoryId);
  const [deals, related, guides, lastVerified, recentlyEnded] = await Promise.all([
    db.deal.findMany({ where: { AND: [base, { retailerId: r.id }] }, include: dealCardInclude, orderBy: [{ isFeatured: "desc" }, { score: "desc" }] }),
    db.retailer.findMany({ where: { isActive: true, id: { not: r.id }, categories: { some: { categoryId: { in: catIds } } } }, orderBy: { popularity: "desc" }, take: 4, include: { _count: { select: { deals: { where: base } } } } }),
    db.article.findMany({ where: { status: "PUBLISHED", OR: [{ retailers: { some: { retailerId: r.id } } }, { categoryId: { in: catIds } }] }, orderBy: { publishedAt: "desc" }, take: 3 }),
    db.deal.findFirst({ where: { retailerId: r.id, verificationStatus: "VERIFIED" }, orderBy: { verifiedAt: "desc" }, select: { verifiedAt: true } }),
    db.deal.count({ where: { retailerId: r.id, status: "EXPIRED" } }),
  ]);
  const codes = deals.filter((d) => d.code);
  const sales = deals.filter((d) => !d.code && !(d.freeShipping || d.offerType === "FREE_SHIPPING"));
  const shipping = deals.filter((d) => !d.code && (d.freeShipping || d.offerType === "FREE_SHIPPING"));
  const exclusive = deals.filter((d) => d.isExclusive);
  const products = deals.filter((d) => d.productName);
  const primary = r.categories.find((c) => c.isPrimary)?.category ?? r.categories[0]?.category;

  return (
    <>
      <Tracker pageType="retailer" entityId={r.id} />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Retailers", href: "/retailers" }, { name: r.name, href: `/retailers/${r.slug}` }]} />
        <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
          <RetailerLogo name={r.name} logoUrl={r.logoUrl} size="lg" />
          <div style={{ flex: 1, minWidth: 240 }}>
            <span className="eyebrow">{primary?.name ?? "Retailer"}</span>
            <h1>{r.name} promo codes & deals</h1>
            <p className="small muted mt-1 mb-0">{deals.length} active offer{deals.length === 1 ? "" : "s"}{codes.length ? ` · ${codes.length} code${codes.length === 1 ? "" : "s"}` : ""}{lastVerified?.verifiedAt ? ` · Last verified ${formatDate(lastVerified.verifiedAt)}` : ""} · Updated {formatDate(new Date())}</p>
          </div>
          <div className="row">
            <SaveButton kind="retailer" id={r.id} label={r.name} withText />
            {r.websiteUrl && <a className="btn btn-primary btn-sm" href={`/go/r/${r.slug}?src=retailer-page`} target="_blank" rel="nofollow sponsored noopener">Visit {r.name}</a>}
          </div>
        </div>
      </div></header>

      <div className="container section-tight with-aside">
        <div>
          {exclusive.length > 0 && <section className="mb-3"><SectionHead eyebrow="Only here" title="Exclusive offers" /><div className="grid-deals">{exclusive.map((d) => <DealCard key={d.id} deal={d} source={`retailer:${r.slug}`} />)}</div></section>}
          <section className="mb-3"><SectionHead title={`${r.name} promo codes`} /><DealGrid deals={codes.filter((d) => !d.isExclusive)} source={`retailer:${r.slug}`} empty={`No active ${r.name} codes right now. We add new ones as soon as ${r.name} releases them.`} /></section>
          {sales.length > 0 && <section className="mb-3"><SectionHead title="Sales & discounts" subtitle="No code needed." /><DealGrid deals={sales.filter((d) => !d.isExclusive)} source={`retailer:${r.slug}`} /></section>}
          {shipping.length > 0 && <section className="mb-3"><SectionHead title="Free shipping" /><DealGrid deals={shipping} source={`retailer:${r.slug}`} /></section>}
          {products.length > 0 && <section className="mb-3"><SectionHead title="Featured products" /><DealGrid deals={products} source={`retailer:${r.slug}`} /></section>}
          {recentlyEnded > 0 && <p className="small muted">{recentlyEnded} expired {r.name} offer{recentlyEnded === 1 ? " has" : "s have"} been removed from this page.</p>}
          {guides.length > 0 && <section className="mt-4"><SectionHead title="Guides" href="/guides" /><div className="grid grid-3">{guides.map((a) => <ArticleCard key={a.id} a={a} />)}</div></section>}
        </div>
        <aside className="aside-sticky">
          <div className="surface" style={{ padding: 20 }}>
            <h2 style={{ fontSize: "1.15rem" }} className="mb-1">About {r.name}</h2>
            {r.description && <p className="small" style={{ color: "var(--ink-2)" }}>{r.description}</p>}
            <ul className="info-list">
              <li><span>Categories</span><span style={{ textAlign: "right" }}>{r.categories.map((c, i) => <span key={c.categoryId}>{i ? ", " : ""}<Link href={`/categories/${c.category.slug}`}>{c.category.name}</Link></span>)}</span></li>
              <li><span>Active offers</span><span>{deals.length}</span></li>
              <li><span>Last verified</span><span>{lastVerified?.verifiedAt ? formatDate(lastVerified.verifiedAt) : "Not yet"}</span></li>
            </ul>
            {r.termsSummary && <><h3 className="mt-2 mb-1" style={{ fontSize: "1rem" }}>Store policies</h3><p className="small muted mb-0">{r.termsSummary}</p></>}
          </div>
          <NewsletterInline source={`retailer:${r.slug}`} title={`Never miss a ${r.name} sale`} interests={primary?.interestTag ? [primary.interestTag] : []} />
          {related.length > 0 && <div><h2 style={{ fontSize: "1.15rem" }} className="mb-2">Similar stores</h2><div className="grid">{related.map((x) => <RetailerTile key={x.id} r={x} />)}</div></div>}
        </aside>
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Store", name: r.name, url: siteUrl(`/retailers/${r.slug}`), description: r.description ?? undefined, makesOffer: deals.slice(0, 10).map((d) => ({ "@type": "Offer", name: d.title, url: siteUrl(`/deal/${d.slug}`), priceValidUntil: d.endsAt?.toISOString() })) }} />
    </>
  );
}
