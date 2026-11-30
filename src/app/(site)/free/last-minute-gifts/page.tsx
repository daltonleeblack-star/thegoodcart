import type { Metadata } from "next";
import Link from "next/link";
import { withSeo } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NewsletterForm } from "@/components/NewsletterForm";
import { PageBanner } from "@/components/Picture";
import { Tracker } from "@/components/Tracker";
import { LEAD_MAGNET, leadMagnetActive } from "@/lib/leadMagnet";

export async function generateMetadata(): Promise<Metadata> {
  return withSeo({
    title: `${LEAD_MAGNET.title}: a free list from The Good Cart`,
    description: "A free list of gift deals under $50 that can still arrive in time, plus The Weekly Cart every Monday.",
    alternates: { canonical: LEAD_MAGNET.href },
  });
}

export default function LastMinuteGiftsPage() {
  const active = leadMagnetActive();
  return (
    <>
      <Tracker pageType="lead-magnet" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Newsletter", href: "/newsletter" }, { name: LEAD_MAGNET.title, href: LEAD_MAGNET.href }]} />
        <span className="eyebrow">Free gift list</span>
        <h1>{LEAD_MAGNET.title}</h1>
        <p className="lede mt-2">Running out of time? Get a short list of gift deals under $50, grouped by category, plus a few tips for getting gifts there in time.</p>
        <PageBanner wide src="/images/site/seasonal-holiday.webp" alt="Wrapped holiday gifts on a table" />
      </div></header>
      <section className="section-tight"><div className="container with-aside">
        <div>
          <h2 style={{ fontSize: "1.4rem" }}>What you get</h2>
          <ul className="lead-list">
            <li>Gift deals at $50 or less, updated as new ones come in through December 22.</li>
            <li>Simple tips for beating shipping cutoffs, like checking each store&apos;s deadline and using in-store pickup.</li>
            <li>The Weekly Cart every Monday: one email with the week&apos;s best deals. Unsubscribe anytime.</li>
          </ul>
          <p className="small muted mt-2">I may earn a commission when you buy through links on the list. It never changes your price. <Link href="/affiliate-disclosure">How this works</Link></p>
        </div>
        <div className="surface" style={{ padding: 24 }}>
          {active ? (
            <>
              <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Send me the list</h2>
              <NewsletterForm source={LEAD_MAGNET.source} compact showInterests={false} buttonLabel="Send me the list" success={{ href: LEAD_MAGNET.listHref, label: "Open the gift list" }} />
            </>
          ) : (
            <>
              <h2 style={{ fontSize: "1.4rem" }} className="mb-2">This year&apos;s list has wrapped up</h2>
              <p className="small muted">Thanks for stopping by. Sign up for The Weekly Cart and you&apos;ll get the next one first.</p>
              <NewsletterForm source="lead:gifts-under-50:ended" compact showInterests={false} />
            </>
          )}
        </div>
      </div></section>
    </>
  );
}
