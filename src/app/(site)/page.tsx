import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import Link from "next/link";
import type { Category, Retailer, SeasonalEvent, Article } from "@prisma/client";
import { loadHomepage } from "@/lib/homepage";
import { dealBadges, savingsLabel, type DealCardData } from "@/lib/deals";
import { getSettings } from "@/lib/settings";
import { timeLeft, siteUrl } from "@/lib/utils";
import { DealCard, DealGrid } from "@/components/DealCard";
import { DealActions } from "@/components/DealActions";
import { Badges } from "@/components/Badges";
import { SectionHead } from "@/components/SectionHead";
import { SearchBar } from "@/components/SearchBar";
import { CategoryTile, RetailerTile, ArticleCard } from "@/components/Tiles";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ alternates: { canonical: "/" } }); }
import { NewsletterBlock } from "@/components/NewsletterBlock";
import { RetailerLogo } from "@/components/RetailerLogo";
import { Icon } from "@/components/Icon";
import { Picture } from "@/components/Picture";
import { Tracker } from "@/components/Tracker";
import { JsonLd } from "@/components/JsonLd";
import { LEAD_MAGNET, leadMagnetActive } from "@/lib/leadMagnet";

export const dynamic = "force-dynamic";

function HeroArt({ imageUrl, alt }: { imageUrl: string; alt: string }) {
  return imageUrl ? <Picture className="photo" src={imageUrl} alt={alt} loading="eager" width={1200} height={1500} /> : (
    <svg className="art-fallback" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The Good Cart">
      <defs><radialGradient id="g" cx="70%" cy="25%" r="80%"><stop offset="0" stopColor="#2E4A3D" /><stop offset="1" stopColor="#1F3329" /></radialGradient></defs>
      <rect width="400" height="500" fill="url(#g)" />
      {[210, 160, 110, 60].map((r, i) => <circle key={r} cx="290" cy="130" r={r} fill="none" stroke={i % 2 ? "#ECE7DC" : "#B08D57"} strokeOpacity={0.14 + i * 0.08} />)}
      <g transform="translate(222 70) scale(2.15)" fill="none" stroke="#ECE7DC" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" opacity=".92">
        <path d="M5 13.5H12.5L19.6 42H49.6L56 19.5H14.1" /><circle cx="24" cy="50.5" r="3" /><circle cx="45.5" cy="50.5" r="3" /><circle cx="35" cy="30.75" r="6.6" /><circle cx="35" cy="30.75" r="2.5" fill="#B08D57" stroke="none" />
      </g>
      <text x="28" y="262" fill="#B08D57" fontFamily="var(--font-grotesk), sans-serif" fontSize="10" letterSpacing="4.2">GOOD FINDS · GREAT SAVINGS</text>
    </svg>
  );
}

function DealOfTheDay({ d }: { d: DealCardData }) {
  return (
    <div className="dotd surface" style={{ padding: 18, boxShadow: "var(--shadow-lg)" }}>
      <div className="row between mb-1">
        <span className="eyebrow mb-0">Deal of the Day</span>
        <Badges badges={dealBadges(d).slice(0, 2)} />
      </div>
      <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
        <RetailerLogo name={d.retailer.name} logoUrl={d.retailer.logoUrl} />
        <div style={{ minWidth: 0 }}>
          <div className="serif" style={{ fontSize: "1.45rem", lineHeight: 1.15 }}>{savingsLabel(d)} at {d.retailer.name}</div>
          <p className="small muted mb-1 mt-1"><Link href={`/deal/${d.slug}`}>{d.title}</Link></p>
        </div>
      </div>
      <DealActions id={d.id} code={d.code} retailer={d.retailer.name} source="home-dotd" />
      {d.endsAt && <p className="xs muted mb-0 mt-1"><Icon name="clock" size={12} className="" /> {timeLeft(d.endsAt)}</p>}
    </div>
  );
}

export default async function HomePage() {
  const [{ sections, data }, settings] = await Promise.all([loadHomepage(), getSettings(["site.heroImageUrl", "site.heroImageAlt"])]);
  const dotd = data.DEAL_OF_THE_DAY as DealCardData | null;
  const cats = (data.CATEGORIES as (Category & { _count: { deals: number } })[] | undefined) ?? [];
  const byKey = Object.fromEntries(sections.map((s) => [s.key, s]));

  const renderSection = (key: string) => {
    const s = byKey[key];
    const d = data[key];
    switch (key) {
      case "BEST_DEALS": case "TRENDING_CODES": case "NEW_DEALS": {
        const deals = d as DealCardData[];
        if (!deals?.length) return null;
        const href = { BEST_DEALS: "/deals", TRENDING_CODES: "/deals/codes", NEW_DEALS: "/deals/new" }[key];
        return <section key={key} className="section-tight"><div className="container"><SectionHead title={s.title} subtitle={s.subtitle} href={href} /><DealGrid deals={deals} source={`home-${key.toLowerCase()}`} /></div></section>;
      }
      case "EXCLUSIVE": case "ENDING_SOON": case "UNDER_25": case "EDITORS_PICKS": {
        const deals = d as DealCardData[];
        if (!deals?.length) return null;
        const href = { EXCLUSIVE: "/deals/exclusive", ENDING_SOON: "/deals/ending-soon", UNDER_25: "/deals/under-25", EDITORS_PICKS: "/deals?sort=editors" }[key];
        const tone = key === "EXCLUSIVE" ? "band" : "";
        return <section key={key} className={`section-tight ${tone}`}><div className="container"><SectionHead eyebrow={key === "EXCLUSIVE" ? "Only here" : key === "EDITORS_PICKS" ? "Chosen by people" : undefined} title={s.title} subtitle={s.subtitle} href={href} /><div className="scroller fit-4">{deals.map((x) => <DealCard key={x.id} deal={x} source={`home-${key.toLowerCase()}`} />)}</div></div></section>;
      }
      case "POPULAR_RETAILERS": {
        const rs = d as (Retailer & { _count: { deals: number } })[];
        if (!rs?.length) return null;
        return <section key={key} className="section-tight"><div className="container"><SectionHead title={s.title} subtitle={s.subtitle} href="/retailers" linkLabel="All retailers" /><div className="grid grid-4">{rs.map((r) => <RetailerTile key={r.id} r={r} />)}</div></div></section>;
      }
      case "CATEGORIES":
        return <section key={key} className="section-tight"><div className="container"><SectionHead title={s.title} subtitle={s.subtitle} href="/categories" linkLabel="All categories" /><div className="grid grid-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 170px), 1fr))" }}>{cats.map((c) => <CategoryTile key={c.id} c={c} />)}</div></div></section>;
      case "SEASONAL": {
        const { events, deals } = d as { events: SeasonalEvent[]; deals: DealCardData[] };
        if (!events?.length) return null;
        return (
          <section key={key} className="section-tight"><div className="container">
            <SectionHead eyebrow="In season" title={s.title} subtitle={s.subtitle} href="/seasonal" />
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))" }}>
              {events.slice(0, 1).map((e) => (
                <Link key={e.id} href={`/seasonal/${e.slug}`} className="seasonal-card">
                  <div className="rings" style={{ width: 300, height: 300, right: -90, top: -110 }} />
                  <div className="rings" style={{ width: 180, height: 180, right: -30, top: -50 }} />
                  <span className="eyebrow" style={{ color: "var(--brass)" }}>Seasonal savings</span>
                  <h3>{e.name}</h3>
                  {e.intro && <p className="muted small mb-1 mt-1">{e.intro.slice(0, 120)}{e.intro.length > 120 ? "…" : ""}</p>}
                  <span className="small" style={{ textDecoration: "underline", textDecorationColor: "var(--brass)" }}>Shop the edit →</span>
                </Link>
              ))}
              {deals.slice(0, 3).map((x) => <DealCard key={x.id} deal={x} source="home-seasonal" compact />)}
            </div>
          </div></section>
        );
      }
      case "INSPIRATION": {
        const as = d as Article[];
        if (!as?.length) return null;
        return <section key={key} className="section"><div className="container"><SectionHead eyebrow="Shopping guides" title={s.title} subtitle={s.subtitle} href="/guides" linkLabel="All guides" /><div className="grid grid-3">{as.map((a) => <ArticleCard key={a.id} a={a} />)}</div></div></section>;
      }
      case "NEWSLETTER":
        return <section key={key} className="section-tight"><div className="container"><NewsletterBlock source="homepage" /></div></section>;
      default: return null;
    }
  };

  return (
    <>
      <Tracker pageType="home" />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "The Good Cart", url: siteUrl("/"), potentialAction: { "@type": "SearchAction", target: `${siteUrl("/search")}?q={search_term_string}`, "query-input": "required name=search_term_string" } }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: "The Good Cart", url: siteUrl("/"), logo: siteUrl("/brand/app-icon.png"), slogan: "Shop smarter. Find more. Save well." }} />
      <section className="hero">
        <div className="rings" style={{ width: 720, height: 720, left: -420, top: -260 }} />
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Your destination for everyday savings</span>
            <h1>Shop smarter. Find more. <em>Save well.</em></h1>
            <p className="lede">Discover the best promo codes, deals, discounts, and special offers from the retailers you love.</p>
            <div style={{ maxWidth: 560 }}><SearchBar large id="q-hero" /></div>
            <div className="row mt-3">
              <Link href="/deals" className="btn btn-primary">Browse Deals <Icon name="arrow" size={16} /></Link>
              <Link href="/deals/verified" className="btn btn-outline">See verified codes</Link>
            </div>
            <div className="hero-quick">
              <span>Popular:</span>
              {cats.slice(0, 5).map((c) => <Link key={c.id} href={`/categories/${c.slug}`} className="chip">{c.shortName ?? c.name}</Link>)}
            </div>
          </div>
          <div className="hero-art">
            <HeroArt imageUrl={settings["site.heroImageUrl"]} alt={settings["site.heroImageAlt"]} />
            {dotd && <DealOfTheDay d={dotd} />}
          </div>
        </div>
      </section>

      {leadMagnetActive() && (
        <section className="lead-strip"><div className="container lead-strip-row">
          <div><span className="eyebrow" style={{ color: "var(--brass)" }}>Free gift list</span><p className="mb-0"><strong>{LEAD_MAGNET.title}</strong>: gift deals that can still arrive in time, plus The Weekly Cart every Monday.</p></div>
          <Link href={LEAD_MAGNET.href} className="btn btn-light btn-sm">Get the free list</Link>
        </div></section>
      )}

      <section className="section-tight" style={{ borderTop: "1px solid var(--line-soft)", borderBottom: "1px solid var(--line-soft)", background: "var(--paper-25)" }}>
        <div className="container trust-row">
          <div className="t"><span className="i"><Icon name="shield" size={18} /></span><div><h3>Honest labels</h3><p>&ldquo;Verified&rdquo; means a person checked it, with the date. Never guessed.</p></div></div>
          <div className="t"><span className="i"><Icon name="clock" size={18} /></span><div><h3>No expired clutter</h3><p>Offers drop off the site the moment they end.</p></div></div>
          <div className="t"><span className="i"><Icon name="spark" size={18} /></span><div><h3>Value comes first</h3><p>Ranking reflects real savings and shopper feedback, never our commission.</p></div></div>
          <div className="t"><span className="i"><Icon name="user" size={18} /></span><div><h3>No account needed</h3><p>Browse, copy codes and save favorites without signing up.</p></div></div>
        </div>
      </section>

      {sections.filter((s) => s.key !== "DEAL_OF_THE_DAY").map((s) => renderSection(s.key))}
    </>
  );
}
