import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { search } from "@/lib/search";
import { SearchBar } from "@/components/SearchBar";
import { DealGrid } from "@/components/DealCard";
import { RetailerTile, CategoryTile, ArticleCard } from "@/components/Tiles";
import { SectionHead } from "@/components/SectionHead";
import { Tracker } from "@/components/Tracker";

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const res = await search(q);
  const total = res.deals.length + res.retailers.length;
  if (q) await db.searchQuery.create({ data: { query: q.toLowerCase().trim(), resultsCount: total } }).catch(() => {});
  const popular = q ? [] : await db.searchQuery.groupBy({ by: ["query"], where: { resultsCount: { gt: 0 }, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, _count: true, orderBy: { _count: { query: "desc" } }, take: 10 });

  return (
    <>
      <Tracker pageType="search" />
      <header className="page-head"><div className="container">
        <span className="eyebrow">Search</span>
        <h1>{q ? <>Results for &ldquo;{q}&rdquo;</> : "What are you shopping for?"}</h1>
        <div className="mt-2" style={{ maxWidth: 640 }}><SearchBar large defaultValue={q} id="q-page" autoFocus={!q} /></div>
        {q && <p className="small muted mt-2 mb-0">{res.deals.length} deal{res.deals.length === 1 ? "" : "s"} · {res.retailers.length} store{res.retailers.length === 1 ? "" : "s"} · {res.categories.length} categor{res.categories.length === 1 ? "y" : "ies"}</p>}
        {popular.length > 0 && <div className="chips mt-2">{popular.map((p) => <Link key={p.query} className="chip" href={`/search?q=${encodeURIComponent(p.query)}`}>{p.query}</Link>)}</div>}
      </div></header>
      {q && (
        <div className="container section-tight">
          {res.retailers.length > 0 && <section className="mb-3"><SectionHead title="Stores" /><div className="grid grid-4">{res.retailers.map((r) => <RetailerTile key={r.id} r={r} />)}</div></section>}
          {res.categories.length > 0 && <section className="mb-3"><SectionHead title="Categories" /><div className="grid grid-4">{res.categories.map((c) => <CategoryTile key={c.id} c={c} />)}</div></section>}
          <section className="mb-3"><SectionHead title="Deals" /><DealGrid deals={res.deals} source="search" empty="No active deals match that search. Try a store name, a category, or something broader like “shoes”." /></section>
          {res.articles.length > 0 && <section><SectionHead title="Guides" /><div className="grid grid-3">{res.articles.map((a) => <ArticleCard key={a.id} a={a} />)}</div></section>}
        </div>
      )}
    </>
  );
}
