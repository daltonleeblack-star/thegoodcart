import { LEGAL, UPDATED } from "@/content/legal";
import { renderMarkdown } from "@/lib/markdown";
import { Breadcrumbs } from "./Breadcrumbs";

export function LegalPage({ slug }: { slug: string }) {
  const p = LEGAL[slug];
  return (
    <>
      <header className="page-head"><div className="container" style={{ maxWidth: 820 }}>
        <Breadcrumbs items={[{ name: p.title, href: `/${slug}` }]} />
        <span className="eyebrow">{p.eyebrow}</span>
        <h1>{p.title}</h1>
        <p className="lede mt-2">{p.description}</p>
      </div></header>
      <section className="section-tight"><div className="container" style={{ maxWidth: 820 }}>
        <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />
        {slug !== "about" && <p className="small muted mt-3">Last updated {UPDATED}.</p>}
      </div></section>
    </>
  );
}
