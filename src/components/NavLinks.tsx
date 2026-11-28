"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && !items.some((i) => i.href !== href && i.href.startsWith(href) && path.startsWith(i.href))));
  return (
    <ul>
      {items.map((i) => <li key={i.href}><Link href={i.href} aria-current={active(i.href) ? "page" : undefined}>{i.label}</Link></li>)}
    </ul>
  );
}
