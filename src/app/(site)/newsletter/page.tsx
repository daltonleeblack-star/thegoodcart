import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { PageBanner } from "@/components/Picture";
import { NEWSLETTERS } from "@/lib/constants";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { NewsletterForm } from "@/components/NewsletterForm";
import { Tracker } from "@/components/Tracker";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Newsletter: The Weekly Cart", description: "Sign up for The Weekly Cart, Fresh Finds, Seasonal Savings and Category Picks. The best deals, delivered thoughtfully.", alternates: { canonical: "/newsletter" } }); }

export default function NewsletterPage() {
  return (
    <>
      <Tracker pageType="newsletter" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Newsletter", href: "/newsletter" }]} />
        <span className="eyebrow">Newsletter</span>
        <h1>Good finds, delivered</h1>
        <p className="lede mt-2">Pick what you&apos;d like to hear about. We send what&apos;s useful and nothing else. Unsubscribe in one click, anytime.</p>
        <PageBanner wide src="/images/site/newsletter-weekly-feature.webp" alt="This week's good finds from The Weekly Cart" />
      </div></header>
      <section className="section-tight"><div className="container with-aside">
        <div className="grid grid-2">
          {Object.entries(NEWSLETTERS).map(([k, n]) => (
            <div key={k} className="surface" style={{ padding: 22 }}>
              <span className="eyebrow">{k === "WEEKLY_CART" ? "Weekly · Mondays" : k === "FRESH_FINDS" ? "When new deals land" : k === "SEASONAL_SAVINGS" ? "Around big events" : "Based on your interests"}</span>
              <h2 style={{ fontSize: "1.4rem" }}>{n.name}</h2>
              <p className="small muted mb-0 mt-1">{n.blurb}</p>
            </div>
          ))}
        </div>
        <div className="surface" style={{ padding: 24 }}>
          <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Sign up</h2>
          <NewsletterFormFull />
        </div>
      </div></section>
    </>
  );
}

function NewsletterFormFull() {
  return <NewsletterForm source="newsletter-page" compact />;
}
