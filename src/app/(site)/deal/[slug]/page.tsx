import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { activeDealWhere, dealBadges, dealCardInclude, savingsLabel } from "@/lib/deals";
import { OFFER_TYPE_LABELS } from "@/lib/constants";
import { formatDate, siteUrl, timeLeft } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Badges } from "@/components/Badges";
import { DealActions } from "@/components/DealActions";
import { DealGrid } from "@/components/DealCard";
import { RetailerLogo } from "@/components/RetailerLogo";
import { SaveButton } from "@/components/SaveButton";
import { ShareButton } from "@/components/ShareButton";
import { ReportForm } from "@/components/ReportForm";
import { NewsletterInline } from "@/components/NewsletterBlock";
import { RecentlyViewed, Tracker } from "@/components/Tracker";
import { JsonLd } from "@/components/JsonLd";
import { SectionHead } from "@/components/SectionHead";

type Params = { slug: string };
const getDeal = (slug: string) => db.deal.findUnique({ where: { slug }, include: { ...dealCardInclude, integration: { select: { name: true } }, retailer: { select: { id: true, slug: true, name: true, logoUrl: true, brandColor: true, termsSummary: true } } } });

function isLive(d: { status: string; startsAt: Date | null; endsAt: Date | null }) {
  const now = new Date();
  return d.status === "PUBLISHED" && (!d.startsAt || d.startsAt <= now) && (!d.endsAt || d.endsAt > now);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const d = await getDeal((await params).slug);
  if (!d) return {};
  const live = isLive(d);
  return withSeo({
    title: `${savingsLabel(d)} at ${d.retailer.name}: ${d.title}`.slice(0, 70),
    description: `${d.title}. ${d.code ? `Use code ${d.code}. ` : ""}${d.endsAt ? `Ends ${formatDate(d.endsAt)}.` : ""}`.slice(0, 160),
    alternates: { canonical: `/deal/${d.slug}` },
    robots: live && !d.isDemo ? undefined : { index: false, follow: true },
  });
}

export default async function DealPage({ params }: { params: Promise<Params> }) {
  const d = await getDeal((await params).slug);
  if (!d || ["DRAFT", "PENDING_REVIEW", "REJECTED"].includes(d.status)) notFound();
  const live = isLive(d);
  const related = await db.deal.findMany({ where: { AND: [activeDealWhere(), { id: { not: d.id } }, { OR: [{ retailerId: d.retailerId }, { categoryId: d.categoryId ?? undefined }] }] }, include: dealCardInclude, orderBy: { score: "desc" }, take: 4 });

  return (
    <>
      <Tracker pageType="deal" entityId={d.id} />
      <RecentlyViewed id={d.id} />
      <div className="container section-tight">
        <Breadcrumbs items={[{ name: d.retailer.name, href: `/retailers/${d.retailer.slug}` }, { name: savingsLabel(d), href: `/deal/${d.slug}` }]} />
        <div className="with-aside">
          <article>
            <div className="row mb-2"><RetailerLogo name={d.retailer.name} logoUrl={d.retailer.logoUrl} size="md" /><div><Link href={`/retailers/${d.retailer.slug}`} className="small" style={{ fontWeight: 500 }}>{d.retailer.name}</Link><div className="xs muted">{OFFER_TYPE_LABELS[d.offerType] ?? "Offer"}{d.category ? ` · ${d.category.name}` : ""}</div></div></div>
            <span className="eyebrow">{live ? (d.code ? "Promo code" : "Deal") : "This offer has ended"}</span>
            <h1 style={{ fontSize: "clamp(2rem, 4.4vw, 3rem)" }}>{savingsLabel(d)} <span style={{ color: "var(--sage)" }}>at {d.retailer.name}</span></h1>
            <p className="lede mt-2">{d.title}</p>
            <Badges badges={dealBadges(d)} />
            {live ? (
              <div className="surface mt-3" style={{ padding: 22, maxWidth: 520 }}>
                <DealActions id={d.id} code={d.code} retailer={d.retailer.name} source="deal-page" large />
                <p className="xs muted mt-2 mb-0">You&apos;ll finish your purchase on {d.retailer.name}&apos;s website. We may earn a commission at no cost to you. <Link href="/affiliate-disclosure">Learn more</Link></p>
              </div>
            ) : (
              <div className="empty mt-3" style={{ textAlign: "left" }}>
                <h3>This offer is no longer active</h3>
                <p className="mb-1">It ended {d.endsAt ? formatDate(d.endsAt) : "recently"}. We keep the page so links don&apos;t break, but it isn&apos;t available anymore.</p>
                <Link href={`/retailers/${d.retailer.slug}`} className="btn btn-primary btn-sm">See current {d.retailer.name} offers</Link>
              </div>
            )}
            {d.description && <div className="prose mt-3"><h2 style={{ fontSize: "1.4rem", marginTop: 0 }}>About this offer</h2><p>{d.description}</p></div>}
            <div className="prose mt-3">
              <h2 style={{ fontSize: "1.4rem" }}>Terms & restrictions</h2>
              <p>{d.terms || "The retailer hasn't published specific restrictions for this offer. Exclusions may still apply at checkout."}</p>
              {d.minimumPurchase && <p>Minimum purchase: ${d.minimumPurchase}.</p>}
            </div>
            <div className="row mt-3"><SaveButton kind="deal" id={d.id} label={d.title} withText /><ShareButton title={`${savingsLabel(d)} at ${d.retailer.name}`} url={siteUrl(`/deal/${d.slug}`)} /></div>
            <div className="mt-2"><ReportForm dealId={d.id} /></div>
          </article>
          <aside className="aside-sticky">
            <div className="surface" style={{ padding: 20 }}>
              <h2 className="mb-1" style={{ fontSize: "1.15rem" }}>Offer details</h2>
              <ul className="info-list">
                <li><span>Status</span><span>{live ? timeLeft(d.endsAt) ?? "Active, no set end date" : "Ended"}</span></li>
                {d.startsAt && <li><span>Started</span><span>{formatDate(d.startsAt)}</span></li>}
                <li><span>Expires</span><span>{d.endsAt ? formatDate(d.endsAt) : "Not specified"}</span></li>
                <li><span>Verification</span><span>{d.verificationStatus === "VERIFIED" && d.verifiedAt ? `Verified ${formatDate(d.verifiedAt)}` : "Not yet verified"}</span></li>
                <li><span>Source</span><span>{d.isDemo ? "Demo data" : d.source === "IMPORT" ? `${d.integration?.name ?? "Affiliate"} feed` : d.source === "SUBMISSION" ? "Shopper submission" : "Good Cart editors"}</span></li>
                {d.workedYes + d.workedNo > 0 && <li><span>Shopper reports</span><span>{d.workedYes} worked · {d.workedNo} didn&apos;t</span></li>}
                {d.freeShipping && <li><span>Shipping</span><span>Free shipping</span></li>}
              </ul>
              {d.verificationStatus !== "VERIFIED" && <p className="xs muted mt-1 mb-0">Not verified means our team hasn&apos;t personally tested it yet. Codes come from the retailer or its affiliate network.</p>}
            </div>
            <NewsletterInline source={`deal:${d.slug}`} title={`Get ${d.retailer.name} deals in your inbox`} />
          </aside>
        </div>
      </div>
      {related.length > 0 && <section className="section-tight band"><div className="container"><SectionHead title="You might also like" href={`/retailers/${d.retailer.slug}`} linkLabel={`More from ${d.retailer.name}`} /><DealGrid deals={related} source="deal-related" /></div></section>}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Offer", name: d.title, description: d.description ?? d.title, url: siteUrl(`/deal/${d.slug}`), validFrom: d.startsAt?.toISOString(), priceValidUntil: d.endsAt?.toISOString(), availability: live ? "https://schema.org/InStock" : "https://schema.org/Discontinued", seller: { "@type": "Organization", name: d.retailer.name } }} />
    </>
  );
}
