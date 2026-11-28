"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import { SearchBar } from "./SearchBar";

export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  return (
    <details className="mobile-menu" ref={ref}>
      <summary className="icon-btn" aria-label="Menu"><Icon name="menu" /></summary>
      <div className="mobile-panel">
        <SearchBar id="q-mobile" />
        <nav aria-label="Mobile" className="mt-2">
          {items.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}
          <Link href="/saved">Saved & favorites</Link>
          <Link href="/submit-a-deal">Submit a deal</Link>
        </nav>
      </div>
    </details>
  );
}
