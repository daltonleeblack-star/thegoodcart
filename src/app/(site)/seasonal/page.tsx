import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import { db } from "@/lib/db";
import { activeDealWhere } from "@/lib/deals";
import { formatDate } from "@/lib/utils";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Seasonal Savings & Holiday Deals", description: "Holiday and seasonal shopping events, with the live deals that go with them.", alternates: { canonical: "/seasonal" } }); }

export default async function SeasonalIndex() {
  const now = new Date();
  const events = await db.seasonalEvent.findMany({ where: { isActive: true }, orderBy: { startsAt: "asc" } });
  const counts = await Promise.all(events.map((e) => db.deal.count({ where: { AND: [activeDealWhere(now), { seasonalTag: e.slug }] } })));
  return (
    <>
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Seasonal", href: "/seasonal" }]} />
        <span className="eyebrow">Seasonal savings</span>
        <h1>Shop the season</h1>
        <p className="lede mt-2">The year&apos;s big shopping moments, with the offers worth planning around.</p>
      </div></header>
      <section className="section-tight"><div className="container grid grid-3">
        {events.map((e, i) => (
          <Link key={e.id} href={`/seasonal/${e.slug}`} className="seasonal-card" style={{ background: i % 2 ? "var(--deep-forest)" : "var(--forest)" }}>
            <div className="rings" style={{ width: 260, height: 260, right: -90, top: -100 }} />
            <span className="eyebrow" style={{ color: "var(--brass)" }}>{e.startsAt ? formatDate(e.startsAt, { month: "short", day: "numeric" }) : "Ongoing"}{e.endsAt ? ` – ${formatDate(e.endsAt, { month: "short", day: "numeric" })}` : ""}</span>
            <h3>{e.name}</h3>
            <p className="muted small mb-0">{counts[i]} live offer{counts[i] === 1 ? "" : "s"}</p>
          </Link>
        ))}
      </div></section>
    </>
  );
}
