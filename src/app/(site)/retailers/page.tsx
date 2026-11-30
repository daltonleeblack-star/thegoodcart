import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { PageBanner } from "@/components/Picture";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { RetailerTile } from "@/components/Tiles";
import { Tracker } from "@/components/Tracker";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Retailer Directory: Promo Codes by Store", description: "Browse retailers A to Z, by category, popularity and active deals. Find current promo codes and sales for each store.", alternates: { canonical: "/retailers" } }); }

type SP = Record<string, string | undefined>;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");

export default async function RetailersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const view = sp.view ?? "az";
  const where: Prisma.RetailerWhereInput = { isActive: true };
  if (sp.category) where.categories = { some: { category: { slug: sp.category } } };
  if (view === "featured") where.isFeatured = true;
  if (view === "active") where.deals = { some: activeDealWhere() };
  if (sp.q) where.name = { contains: sp.q, mode: "insensitive" };
  const orderBy: Prisma.RetailerOrderByWithRelationInput[] = view === "popular" ? [{ popularity: "desc" }, { name: "asc" }] : [{ name: "asc" }];

  const [retailers, cats] = await Promise.all([
    db.retailer.findMany({ where, orderBy, include: { _count: { select: { deals: { where: activeDealWhere() } } } } }),
    db.category.findMany({ where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
  ]);
  const sorted = view === "active" ? [...retailers].sort((a, b) => b._count.deals - a._count.deals) : retailers;
  const groups = new Map<string, typeof retailers>();
  for (const r of sorted) {
    const L = /[a-z]/i.test(r.name[0]) ? r.name[0].toUpperCase() : "#";
    groups.set(L, [...(groups.get(L) ?? []), r]);
  }
  const link = (patch: SP) => { const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]); return `/retailers${p.size ? `?${p}` : ""}`; };

  return (
    <>
      <Tracker pageType="retailers" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Retailers", href: "/retailers" }]} />
        <span className="eyebrow">Retailer directory</span>
        <h1>Find your favorite stores</h1>
        <p className="lede mt-2">{retailers.length} retailers with codes, sales and offers, updated automatically as new promotions arrive.</p>
        <PageBanner src="/images/site/category-small-business.webp" alt="A shop owner in an apron labels a parcel next to a laptop" />
        <form className="row mt-2" method="get" action="/retailers" role="search">
          <label htmlFor="rq" className="sr-only">Search retailers</label>
          <input id="rq" name="q" className="input" placeholder="Search retailers" defaultValue={sp.q} style={{ maxWidth: 320 }} />
          <select name="category" className="select" defaultValue={sp.category ?? ""} style={{ width: "auto" }} aria-label="Category">
            <option value="">All categories</option>{cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <input type="hidden" name="view" value={view} />
          <button className="btn btn-primary btn-sm" type="submit">Filter</button>
        </form>
      </div></header>
      <section className="section-tight"><div className="container">
        <div className="filterbar">
          {[["az", "A–Z"], ["popular", "Most popular"], ["featured", "Featured"], ["active", "Most active deals"]].map(([v, l]) => <Link key={v} href={link({ view: v })} className={`chip ${view === v ? "is-active" : ""}`}>{l}</Link>)}
        </div>
        {view === "az" && <nav className="az mb-3" aria-label="Jump to letter">{LETTERS.map((L) => <a key={L} href={`#letter-${L}`} className={groups.has(L) ? "" : "off"}>{L}</a>)}</nav>}
        {!retailers.length && <div className="empty"><p className="mb-0">No retailers match. Try another filter.</p></div>}
        {view === "az" ? [...groups.entries()].map(([L, rs]) => (
          <section key={L} id={`letter-${L}`} className="mb-3" aria-label={L}>
            <h2 className="mb-2" style={{ fontSize: "1.6rem" }}>{L}</h2>
            <div className="grid grid-4">{rs.map((r) => <RetailerTile key={r.id} r={r} />)}</div>
          </section>
        )) : <div className="grid grid-4">{sorted.map((r) => <RetailerTile key={r.id} r={r} />)}</div>}
      </div></section>
    </>
  );
}
