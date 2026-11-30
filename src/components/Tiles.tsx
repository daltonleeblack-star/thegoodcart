import Link from "next/link";
import { Icon } from "./Icon";
import { RetailerLogo } from "./RetailerLogo";
import { ARTICLE_TYPES } from "@/lib/constants";
import { Picture } from "./Picture";

export function CategoryTile({ c }: { c: { slug: string; name: string; icon: string | null; color: string | null; _count?: { deals: number } } }) {
  return (
    <Link href={`/categories/${c.slug}`} className="cat-tile">
      <span className="accent" style={{ background: c.color ?? "var(--forest)" }} />
      <span className="icon" style={{ color: c.color ?? undefined }}><Icon name={c.icon ?? "tag"} /></span>
      <span>
        <span className="name">{c.name}</span>
        {c._count && <span className="count" style={{ display: "block" }}>{c._count.deals} active deal{c._count.deals === 1 ? "" : "s"}</span>}
      </span>
    </Link>
  );
}

export function RetailerTile({ r }: { r: { slug: string; name: string; logoUrl: string | null; _count?: { deals: number } } }) {
  return (
    <Link href={`/retailers/${r.slug}`} className="retailer-tile">
      <RetailerLogo name={r.name} logoUrl={r.logoUrl} size="md" />
      <span style={{ minWidth: 0 }}>
        <span className="name" style={{ display: "block" }}>{r.name}</span>
        {r._count && <span className="count">{r._count.deals ? `${r._count.deals} active offer${r._count.deals === 1 ? "" : "s"}` : "No active offers"}</span>}
      </span>
    </Link>
  );
}

export function ArticleThumb({ title, imageUrl, alt }: { title: string; imageUrl?: string | null; alt?: string | null }) {
  if (imageUrl) return <Picture src={imageUrl} alt={alt ?? ""} loading="lazy" />;
  // Branded editorial placeholder until a photo is added in the CMS.
  return (
    <svg viewBox="0 0 320 200" width="100%" height="100%" role="img" aria-label={title} preserveAspectRatio="xMidYMid slice">
      <rect width="320" height="200" fill="#1F3329" />
      <circle cx="250" cy="60" r="90" fill="none" stroke="#B08D57" strokeOpacity=".35" />
      <circle cx="250" cy="60" r="60" fill="none" stroke="#B08D57" strokeOpacity=".5" />
      <circle cx="250" cy="60" r="30" fill="none" stroke="#ECE7DC" strokeOpacity=".5" />
      <circle cx="250" cy="60" r="5" fill="#B08D57" />
      <text x="24" y="168" fill="#ECE7DC" fontFamily="Spectral, Georgia, serif" fontSize="22">{title.length > 30 ? title.slice(0, 28) + "…" : title}</text>
    </svg>
  );
}

export function ArticleCard({ a }: { a: { slug: string; title: string; excerpt: string | null; type: string; heroImageUrl: string | null; heroImageAlt: string | null } }) {
  return (
    <Link href={`/guides/${a.slug}`} className="article-card">
      <div className="thumb"><ArticleThumb title={a.title} imageUrl={a.heroImageUrl} alt={a.heroImageAlt} /></div>
      <span className="eyebrow mb-0">{ARTICLE_TYPES[a.type] ?? "Guide"}</span>
      <h3>{a.title}</h3>
      {a.excerpt && <p className="excerpt">{a.excerpt}</p>}
    </Link>
  );
}
