import type { Metadata } from "next";
import Link from "next/link";
import { getDeals, type DealCardData } from "@/lib/deals";
import { DealCard } from "@/components/DealCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Tracker } from "@/components/Tracker";
import { LEAD_MAGNET } from "@/lib/leadMagnet";

export const dynamic = "force-dynamic";

// Subscriber page: reachable from the signup confirmation and welcome email, kept out of search.
export const metadata: Metadata = {
  title: `${LEAD_MAGNET.title} | The Good Cart`,
  robots: { index: false, follow: true },
};

export default async function GiftListPage() {
  const max = LEAD_MAGNET.maxPrice;
  const deals = await getDeals({
    where: {
      isDemo: false,
      OR: [
        // A product deal whose price is $50 or less.
        { productSalePrice: { lte: max, gt: 0 } },
        { productPrice: { lte: max, gt: 0 }, productSalePrice: null },
        // A store-wide holiday gift deal you can use without spending more than $50.
        // Amazon is left out: its gift picks carry no price, so we can't say they fit.
        {
          seasonalTag: "holiday-gifting",
          productPrice: null,
          productSalePrice: null,
          OR: [{ minimumPurchase: null }, { minimumPurchase: { lte: max } }],
          NOT: { retailer: { slug: "amazon" } },
        },
      ],
    },
    take: 60,
  });
  const groups = new Map<string, DealCardData[]>();
  for (const d of deals) {
    const name = d.category?.name ?? "More gift ideas";
    groups.set(name, [...(groups.get(name) ?? []), d]);
  }

  return (
    <>
      <Tracker pageType="lead-magnet-list" />
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: LEAD_MAGNET.title, href: LEAD_MAGNET.href }, { name: "The list", href: LEAD_MAGNET.listHref }]} />
        <span className="eyebrow">Your free gift list</span>
        <h1>{LEAD_MAGNET.title}</h1>
        <p className="lede mt-2">Gift deals at ${max} or less, plus store-wide gift sales you can use without spending more than ${max}, grouped by category. This page updates as new deals come in, so bookmark it and check back.</p>
        <p className="small muted mt-1">I may earn a commission when you buy through these links. It never changes your price.</p>
      </div></header>

      <section className="section-tight"><div className="container">
        <div className="surface lead-tips">
          <h2 style={{ fontSize: "1.2rem" }}>Before you order</h2>
          <ul className="lead-list">
            <li>Check the store&apos;s own holiday shipping cutoff on its site. They differ a lot, and they move.</li>
            <li>Short on time? Look for buy online, pick up in store. It skips shipping entirely.</li>
            <li>Read the deal terms for minimum spends or excluded items before you check out.</li>
          </ul>
        </div>
      </div></section>

      {deals.length === 0 ? (
        <section className="section-tight"><div className="container">
          <div className="empty">
            <h3>The first picks are on their way</h3>
            <p>Gift deals are being added this week. Your Weekly Cart email will let you know when the list fills up. In the meantime, <Link href="/deals">browse today&apos;s deals</Link>.</p>
          </div>
        </div></section>
      ) : (
        [...groups.entries()].map(([name, list]) => (
          <section key={name} className="section-tight"><div className="container">
            <h2 style={{ fontSize: "1.4rem" }} className="mb-2">{name}</h2>
            <div className="grid grid-3">{list.map((d) => <DealCard key={d.id} deal={d} source="lead-gifts-under-50" />)}</div>
          </div></section>
        ))
      )}
    </>
  );
}
