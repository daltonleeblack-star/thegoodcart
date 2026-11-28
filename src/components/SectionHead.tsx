import Link from "next/link";

export function SectionHead({ eyebrow, title, subtitle, href, linkLabel = "See all" }: { eyebrow?: string; title: string; subtitle?: string | null; href?: string; linkLabel?: string }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {href && <Link className="more" href={href}>{linkLabel} →</Link>}
    </div>
  );
}
