import type { Metadata } from "next";
import Link from "next/link";
import { withSeo } from "@/lib/seo";
import { getDeals } from "@/lib/deals";
import { DealCard } from "@/components/DealCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NewsletterBlock } from "@/components/NewsletterBlock";
import { PageBanner } from "@/components/Picture";
import { Tracker } from "@/components/Tracker";
import { LEAD_MAGNET, leadMagnetActive } from "@/lib/leadMagnet";

export const dynamic = "force-dynamic";

const PATH = "/gift-ideas";

export async function generateMetadata(): Promise<Metadata> {
  return withSeo({
    title: "Gifts They'll Actually Use: Holiday Gift Ideas",
    description: "Practical holiday gift ideas people use every day, plus the best gift deals running right now.",
    alternates: { canonical: PATH },
  });
}

/**
 * The one page our social posts and pins point to for holiday gifts.
 * Gift picks (single products, mostly Amazon) come first, then live store-wide gift deals.
 * No prices are shown here: DealCard does not render product prices, which keeps Amazon picks within their rules.
 */
export default async function GiftIdeasPage() {
  const [picks, deals] = await Promise.all([
    getDeals({ where: { isDemo: false, retailer: { slug: "amazon" } }, take: 24 }),
    getDeals({ where: { isDemo: false, category: { slug: "gifts-holidays" }, NOT: { retailer: { slug: "amazon" } } }, take: 24 }),
  ]);

  return (
    <>
      <Tracker pageType="gift-ideas" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Gift ideas", href: PATH }]} />
        <span className="eyebrow">Holiday gift ideas</span>
        <h1>Gifts they&apos;ll actually use</h1>
        <p className="lede mt-2">The best gifts are the ones that don&apos;t end up in a closet by February. Here are a few that tend to get used every day, plus the gift deals worth knowing about right now.</p>
        <p className="small muted mt-1">I may earn a commission when you buy through these links. It never changes your price. As an Amazon Associate I earn from qualifying purchases. <Link href="/affiliate-disclosure">How this works</Link></p>
        <PageBanner wide src="/images/site/seasonal-holiday.webp" alt="Wrapped holiday gifts on a table" />
      </div></header>

      {picks.length > 0 && (
        <section className="section-tight"><div className="container">
          <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Everyday favorites</h2>
          <p className="muted small mb-2">Prices change often, so check the current price on the store&apos;s page.</p>
          <div className="grid grid-3">{picks.map((d) => <DealCard key={d.id} deal={d} source="gift-ideas" />)}</div>
        </div></section>
      )}

      {deals.length > 0 && (
        <section className="section-tight"><div className="container">
          <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Gift deals right now</h2>
          <div className="grid grid-3">{deals.map((d) => <DealCard key={d.id} deal={d} source="gift-ideas" />)}</div>
        </div></section>
      )}

      {picks.length === 0 && deals.length === 0 && (
        <section className="section-tight"><div className="container">
          <div className="empty">
            <h3>New gift ideas are on the way</h3>
            <p>Check back soon, or <Link href="/deals">browse today&apos;s deals</Link>.</p>
          </div>
        </div></section>
      )}

      <section className="section-tight"><div className="container">
        <div className="surface lead-tips">
          <h2 style={{ fontSize: "1.2rem" }}>Getting gifts there in time</h2>
          <ul className="lead-list">
            <li>Check each store&apos;s own holiday shipping cutoff. They differ a lot, and they move.</li>
            <li>Short on time? Buy online and pick up in store skips shipping entirely.</li>
            <li>Read the deal terms for minimum spends or excluded items before you check out.</li>
          </ul>
          {leadMagnetActive() && (
            <p className="small mt-2">Want more ideas? Get the free <Link href={LEAD_MAGNET.href}>{LEAD_MAGNET.title}</Link> list.</p>
          )}
        </div>
      </div></section>

      <section className="section"><div className="container">
        <NewsletterBlock source="gift-ideas" copy="One email a week with the deals worth your time. Free, and you can unsubscribe anytime." />
      </div></section>
    </>
  );
}
