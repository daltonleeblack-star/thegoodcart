import { PageBanner } from "./Picture";
import Link from "next/link";
import type { Category } from "@prisma/client";
import { db } from "@/lib/db";
import { activeDealWhere, classificationWhere, dealCardInclude } from "@/lib/deals";
import { Breadcrumbs } from "./Breadcrumbs";
import { DealGrid } from "./DealCard";
import { SectionHead } from "./SectionHead";
import { CategoryTile, RetailerTile, ArticleCard } from "./Tiles";
import { NewsletterBlock } from "./NewsletterBlock";
import { Tracker } from "./Tracker";
import { JsonLd } from "./JsonLd";
import { siteUrl } from "@/lib/utils";

type Cat = Category & { parent: Category | null; children: Category[] };

export async function CategoryView({ cat }: { cat: Cat }) {
  const ids = [cat.id, ...cat.children.map((c) => c.id)];
  const inCat = { categoryId: { in: ids } };
  const base = activeDealWhere();
  const [featuredRetailers, codes, exclusives, trending, seasonal, sales, related, guides] = await Promise.all([
    db.retailer.findMany({ where: { isActive: true, OR: [{ categories: { some: { categoryId: { in: ids } } } }, { deals: { some: { AND: [base, inCat] } } }] }, orderBy: [{ isFeatured: "desc" }, { popularity: "desc" }], take: 8, include: { _count: { select: { deals: { where: base } } } } }),
    db.deal.findMany({ where: { AND: [base, inCat, { code: { not: null } }] }, include: dealCardInclude, orderBy: [{ isFeatured: "desc" }, { score: "desc" }], take: 8 }),
    db.deal.findMany({ where: { AND: [base, inCat, { isExclusive: true }] }, include: dealCardInclude, orderBy: { score: "desc" }, take: 4 }),
    db.deal.findMany({ where: { AND: [base, inCat] }, include: dealCardInclude, orderBy: [{ clickCount: "desc" }, { copyCount: "desc" }], take: 4 }),
    db.deal.findMany({ where: { AND: [base, inCat, classificationWhere("seasonal")] }, include: dealCardInclude, orderBy: { score: "desc" }, take: 4 }),
    db.deal.findMany({ where: { AND: [base, inCat, { code: null }] }, include: dealCardInclude, orderBy: [{ score: "desc" }], take: 8 }),
    db.category.findMany({ where: { isActive: true, parentId: cat.parentId, id: { not: cat.id } }, take: 4, orderBy: { sortOrder: "asc" }, include: { _count: { select: { deals: { where: base } } } } }),
    db.article.findMany({ where: { status: "PUBLISHED", categoryId: { in: ids } }, orderBy: { publishedAt: "desc" }, take: 3 }),
  ]);
  const path = cat.parent ? `/categories/${cat.parent.slug}/${cat.slug}` : `/categories/${cat.slug}`;
  const crumbs = cat.parent ? [{ name: "Categories", href: "/categories" }, { name: cat.parent.name, href: `/categories/${cat.parent.slug}` }, { name: cat.name, href: path }] : [{ name: "Categories", href: "/categories" }, { name: cat.name, href: path }];
  const shownIds = new Set(codes.map((d) => d.id));
  const exclusivesFiltered = exclusives.filter((d) => !shownIds.has(d.id));
  const total = codes.length + sales.length;

  return (
    <>
      <Tracker pageType="category" entityId={cat.id} />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={crumbs} />
        <span className="eyebrow">{cat.parent ? cat.parent.name : "Category"}</span>
        <h1>{cat.name} deals & promo codes</h1>
        {cat.intro && <p className="lede mt-2">{cat.intro}</p>}
        {cat.children.length > 0 && <div className="chips mt-2">{cat.children.map((s) => <Link key={s.id} className="chip" href={`/categories/${cat.slug}/${s.slug}`}>{s.name}</Link>)}</div>}
        <PageBanner src={cat.bannerUrl ?? cat.parent?.bannerUrl} alt={cat.bannerUrl ? cat.bannerAlt : cat.parent?.bannerAlt} />
      </div></header>

      {featuredRetailers.length > 0 && <section className="section-tight"><div className="container"><SectionHead title={`Featured ${cat.shortName ?? cat.name} retailers`} href="/retailers" /><div className="grid grid-4">{featuredRetailers.map((r) => <RetailerTile key={r.id} r={r} />)}</div></div></section>}
      <section className="section-tight"><div className="container"><SectionHead title="Promo codes" subtitle="Copy the code, then paste it at checkout." /><DealGrid deals={codes} source={`category:${cat.slug}`} empty={`No active ${cat.name.toLowerCase()} codes right now. New ones are added as retailers release them.`} /></div></section>
      {sales.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Sales & offers" subtitle="No code needed." href={`/deals?category=${cat.parent?.slug ?? cat.slug}`} /><DealGrid deals={sales} source={`category:${cat.slug}`} /></div></section>}
      {exclusivesFiltered.length > 0 && <section className="section-tight band"><div className="container"><SectionHead eyebrow="Only here" title="Exclusive offers" /><DealGrid deals={exclusivesFiltered} source={`category:${cat.slug}`} /></div></section>}
      {trending.length > 0 && total > 6 && <section className="section-tight"><div className="container"><SectionHead title="Trending in this category" /><DealGrid deals={trending} source={`category:${cat.slug}`} /></div></section>}
      {(seasonal.length > 0 || cat.seasonalNote) && <section className="section-tight"><div className="container"><SectionHead eyebrow="In season" title="Seasonal picks" subtitle={cat.seasonalNote} href="/seasonal" />{seasonal.length > 0 && <DealGrid deals={seasonal} source={`category:${cat.slug}`} />}</div></section>}
      {guides.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Guides" href="/guides" /><div className="grid grid-3">{guides.map((a) => <ArticleCard key={a.id} a={a} />)}</div></div></section>}
      {cat.description && <section className="section-tight"><div className="container prose"><h2>Shopping {cat.name.toLowerCase()} smarter</h2><p>{cat.description}</p></div></section>}
      {related.length > 0 && <section className="section-tight"><div className="container"><SectionHead title="Related categories" href="/categories" /><div className="grid grid-4">{related.map((c) => <CategoryTile key={c.id} c={c} />)}</div></div></section>}
      <section className="section-tight"><div className="container"><NewsletterBlock source={`category:${cat.slug}`} title={`${cat.shortName ?? cat.name} deals, weekly`} interests={cat.interestTag ? [cat.interestTag] : []} /></div></section>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: `${cat.name} deals`, url: siteUrl(path), description: cat.seoDescription ?? cat.intro ?? undefined }} />
    </>
  );
}
