import Link from "next/link";
import { dealBadges, savingsLabel, type DealCardData } from "@/lib/deals";
import { timeLeft } from "@/lib/utils";
import { Badges } from "./Badges";
import { DealActions } from "./DealActions";
import { RetailerLogo } from "./RetailerLogo";
import { SaveButton } from "./SaveButton";

export function DealCard({ deal, compact, source }: { deal: DealCardData; compact?: boolean; source?: string }) {
  const left = timeLeft(deal.endsAt);
  return (
    <article className={`deal-card ${compact ? "compact" : ""}`} aria-labelledby={`deal-${deal.id}`}>
      <div className="top">
        <RetailerLogo name={deal.retailer.name} logoUrl={deal.retailer.logoUrl} />
        <Link className="retailer-name" href={`/retailers/${deal.retailer.slug}`}>{deal.retailer.name}</Link>
      </div>
      <div className="save-btn"><SaveButton kind="deal" id={deal.id} label={deal.title} /></div>
      <div>
        <div className="savings">{savingsLabel(deal)}</div>
        <h3 className="title mt-1" id={`deal-${deal.id}`} style={{ fontFamily: "var(--font-sans)", fontWeight: 400 }}>
          <Link href={`/deal/${deal.slug}`}>{deal.title}</Link>
        </h3>
      </div>
      <Badges badges={dealBadges(deal)} />
      <DealActions id={deal.id} code={deal.code} retailer={deal.retailer.name} source={source} />
      <div className="meta">
        <span>{left ?? "No set end date"}</span>
        <span>{deal.verificationStatus === "VERIFIED" && deal.verifiedAt ? `Checked ${new Date(deal.verifiedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : deal.code ? "Not yet verified" : ""}</span>
      </div>
    </article>
  );
}

export function DealGrid({ deals, source, empty = "No active deals here right now. Check back soon." }: { deals: DealCardData[]; source?: string; empty?: string }) {
  if (!deals.length) return <div className="empty"><p className="mb-0">{empty}</p></div>;
  return <div className="grid-deals">{deals.map((d) => <DealCard key={d.id} deal={d} source={source} />)}</div>;
}
