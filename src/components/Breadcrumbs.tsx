import Link from "next/link";
import { siteUrl } from "@/lib/utils";
import { JsonLd } from "./JsonLd";

export function Breadcrumbs({ items }: { items: { name: string; href: string }[] }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {all.map((it, i) => (
          <li key={it.href}>{i === all.length - 1 ? <span aria-current="page">{it.name}</span> : <Link href={it.href}>{it.name}</Link>}</li>
        ))}
      </ol>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: siteUrl(it.href) })) }} />
    </nav>
  );
}
