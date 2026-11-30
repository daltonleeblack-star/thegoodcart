import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { PageBanner } from "@/components/Picture";
import { DealListing } from "@/components/DealListing";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Tracker } from "@/components/Tracker";
import { NewsletterBlock } from "@/components/NewsletterBlock";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Shop All Deals & Promo Codes", description: "Every active promo code, sale and special offer on The Good Cart, ranked by real savings. Expired deals are removed automatically.", alternates: { canonical: "/deals" } }); }

export default async function DealsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <>
      <Tracker pageType="deals" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "All deals", href: "/deals" }]} />
        <span className="eyebrow">Shop all deals</span>
        <h1>Every good deal, in one place</h1>
        <p className="lede mt-2">Promo codes, sales and special offers from across the web. Expired offers come down automatically, so what you see is live.</p>
        <PageBanner src="/images/site/category-online-deals.webp" alt="Overhead view of someone shopping on a laptop with a coffee, beside a row of cart icons" />
      </div></header>
      <section className="section-tight"><div className="container"><DealListing basePath="/deals" searchParams={sp} source="deals" /></div></section>
      <section className="section-tight"><div className="container"><NewsletterBlock source="deals-page" /></div></section>
    </>
  );
}
