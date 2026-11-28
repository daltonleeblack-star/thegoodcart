import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import { db } from "@/lib/db";
import { ARTICLE_TYPES } from "@/lib/constants";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ArticleCard } from "@/components/Tiles";
import { NewsletterBlock } from "@/components/NewsletterBlock";
import { Tracker } from "@/components/Tracker";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Shopping Guides, Gift Guides & Savings Tips", description: "Editor-written shopping guides, best-of lists, gift guides and tips for saving money online.", alternates: { canonical: "/guides" } }); }

export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const articles = await db.article.findMany({ where: { status: "PUBLISHED", ...(type && ARTICLE_TYPES[type] ? { type } : {}) }, orderBy: { publishedAt: "desc" } });
  const [lead, ...rest] = articles;
  return (
    <>
      <Tracker pageType="guides" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Shopping guides", href: "/guides" }]} />
        <span className="eyebrow">Shopping guides</span>
        <h1>Shop with intention</h1>
        <p className="lede mt-2">Guides, best-of lists and practical tips from our editors, connected to the deals that make them worth reading.</p>
        <div className="chips mt-2"><Link href="/guides" className={`chip ${!type ? "is-active" : ""}`}>All</Link>{Object.entries(ARTICLE_TYPES).map(([k, v]) => <Link key={k} href={`/guides?type=${k}`} className={`chip ${type === k ? "is-active" : ""}`}>{v}</Link>)}</div>
      </div></header>
      <section className="section-tight"><div className="container">
        {!articles.length && <div className="empty"><p className="mb-0">No guides published here yet.</p></div>}
        {lead && <div className="grid grid-2 mb-3" style={{ alignItems: "center" }}><ArticleCard a={lead} /><div /></div>}
        <div className="grid grid-3">{rest.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
      </div></section>
      <section className="section-tight"><div className="container"><NewsletterBlock source="guides" /></div></section>
    </>
  );
}
