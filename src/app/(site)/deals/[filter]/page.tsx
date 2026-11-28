import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { notFound } from "next/navigation";
import { DealListing } from "@/components/DealListing";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Tracker } from "@/components/Tracker";
import { NewsletterBlock } from "@/components/NewsletterBlock";
import { DEAL_CLASSIFICATIONS, type Classification } from "@/lib/constants";
import { classificationWhere } from "@/lib/deals";

type Params = { filter: string };
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { filter } = await params;
  const c = DEAL_CLASSIFICATIONS[filter as Classification];
  if (!c) return {};
  return withSeo({ title: `${c.label} · Promo Codes & Offers`, description: c.blurb, alternates: { canonical: `/deals/${filter}` } });
}

export default async function FilterPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { filter } = await params;
  const c = DEAL_CLASSIFICATIONS[filter as Classification];
  if (!c) notFound();
  const sp = await searchParams;
  return (
    <>
      <Tracker pageType="deals" entityId={filter} />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "All deals", href: "/deals" }, { name: c.label, href: `/deals/${filter}` }]} />
        <span className="eyebrow">Deals</span>
        <h1>{c.label}</h1>
        <p className="lede mt-2">{c.blurb}</p>
        {filter === "verified" && <p className="small muted mt-1">A deal is marked Verified only after a member of our team has confirmed it works, and we show the date we checked. Codes from network feeds stay unverified until then.</p>}
        {filter === "exclusive" && <p className="small muted mt-1">Exclusive means the retailer or its affiliate network made this offer available for Good Cart shoppers specifically.</p>}
      </div></header>
      <section className="section-tight"><div className="container">
        <DealListing basePath={`/deals/${filter}`} searchParams={sp} where={classificationWhere(filter as Classification)} classification={filter as Classification} source={`deals-${filter}`} />
      </div></section>
      <section className="section-tight"><div className="container"><NewsletterBlock source={`deals-${filter}`} /></div></section>
    </>
  );
}
