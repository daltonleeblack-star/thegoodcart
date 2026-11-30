import Link from "next/link";
import { NewsletterForm } from "./NewsletterForm";

export function Footer({ categories }: { categories: { slug: string; name: string }[] }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <img src="/brand/logo-horizontal-reversed.svg" alt="The Good Cart" width={260} height={83} style={{ height: 64, width: "auto" }} />
            <p className="mt-2" style={{ maxWidth: 360 }}>Shop smarter. Find more. Save well. Promo codes, sales and shopping inspiration from the retailers you love, checked with care.</p>
            <div style={{ maxWidth: 380 }} className="newsletter-block" data-plain>
              <NewsletterForm source="footer" compact showInterests={false} dark />
            </div>
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li><Link href="/deals">All deals</Link></li>
              <li><Link href="/deals/codes">Promo codes</Link></li>
              <li><Link href="/deals/verified">Verified deals</Link></li>
              <li><Link href="/deals/free-shipping">Free shipping</Link></li>
              <li><Link href="/deals/ending-soon">Ending soon</Link></li>
              <li><Link href="/deals/under-25">Under $25</Link></li>
              <li><Link href="/trending">Trending</Link></li>
            </ul>
          </div>
          <div>
            <h4>Categories</h4>
            <ul>{categories.slice(0, 8).map((c) => <li key={c.slug}><Link href={`/categories/${c.slug}`}>{c.name}</Link></li>)}<li><Link href="/categories">All categories</Link></li></ul>
          </div>
          <div>
            <h4>Discover</h4>
            <ul>
              <li><Link href="/retailers">Retailers A–Z</Link></li>
              <li><Link href="/guides">Shopping guides</Link></li>
              <li><Link href="/seasonal">Seasonal savings</Link></li>
              <li><Link href="/newsletter">Newsletter</Link></li>
              <li><Link href="/submit-a-deal">Submit a deal</Link></li>
              <li><Link href="/saved">Saved & favorites</Link></li>
            </ul>
          </div>
          <div>
            <h4>The Good Cart</h4>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/contact">Contact</Link></li>
              <li><a href="mailto:hello@shopgoodcart.com">hello@shopgoodcart.com</a></li>
              <li><Link href="/affiliate-disclosure">Affiliate disclosure</Link></li>
              <li><Link href="/privacy">Privacy policy</Link></li>
              <li><Link href="/terms">Terms of service</Link></li>
              <li><Link href="/cookies">Cookie policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-legal">
          <p className="mb-0"><strong style={{ color: "var(--paper)" }}>Affiliate disclosure:</strong> The Good Cart is reader-supported. When you buy through links on our site we may earn a commission, at no extra cost to you. Purchases are completed on the retailer&apos;s website and are subject to the retailer&apos;s terms. Paid placements are always labeled &ldquo;Sponsored.&rdquo; As an Amazon Associate we earn from qualifying purchases.</p>
          <p className="mb-0">Retailer names and trademarks belong to their owners and are used only to identify their offers; their use doesn&apos;t imply endorsement. © {new Date().getFullYear()} The Good Cart.</p>
        </div>
      </div>
    </footer>
  );
}
