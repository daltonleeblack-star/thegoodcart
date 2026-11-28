import Link from "next/link";
import { Icon } from "./Icon";
import { SearchBar } from "./SearchBar";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/deals", label: "Shop All Deals" },
  { href: "/categories", label: "Categories" },
  { href: "/retailers", label: "Retailers" },
  { href: "/trending", label: "Trending" },
  { href: "/deals/exclusive", label: "Exclusive Offers" },
  { href: "/guides", label: "Shopping Guides" },
  { href: "/newsletter", label: "Newsletter" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-row">
        <Link href="/" className="brand-link" aria-label="The Good Cart home">
          <img src="/brand/logo-horizontal.svg" alt="The Good Cart" width={300} height={96} />
        </Link>
        <div className="header-search desktop"><SearchBar id="q-header" /></div>
        <div className="header-actions">
          <Link href="/search" className="icon-btn mobile-only" aria-label="Search"><Icon name="search" /></Link>
          <Link href="/saved" className="icon-btn" aria-label="Saved deals and favorite stores"><Icon name="heart" /></Link>
          <MobileMenu items={NAV} />
        </div>
      </div>
      <nav className="nav-main" aria-label="Main">
        <div className="container"><NavLinks items={NAV} /></div>
      </nav>
    </header>
  );
}
