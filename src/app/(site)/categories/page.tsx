import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CategoryTile } from "@/components/Tiles";
import { Tracker } from "@/components/Tracker";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Shop by Category", description: "Browse deals and promo codes across 18 shopping categories, from fashion and home to travel, pets and everyday essentials.", alternates: { canonical: "/categories" } }); }

export default async function CategoriesPage() {
  const cats = await db.category.findMany({
    where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" },
    include: { _count: { select: { deals: { where: activeDealWhere() } } }, children: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } } },
  });
  return (
    <>
      <Tracker pageType="categories" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Categories", href: "/categories" }]} />
        <span className="eyebrow">Categories</span>
        <h1>Shop by category</h1>
        <p className="lede mt-2">Whatever&apos;s on your list, start here.</p>
      </div></header>
      <section className="section-tight"><div className="container">
        <div className="grid grid-3">
          {cats.map((c) => (
            <div key={c.id} className="stack">
              <CategoryTile c={c} />
              {c.children.length > 0 && <div className="chips">{c.children.map((s) => <Link key={s.slug} className="chip" href={`/categories/${c.slug}/${s.slug}`}>{s.name}</Link>)}</div>}
            </div>
          ))}
        </div>
      </div></section>
    </>
  );
}
