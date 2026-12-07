import Link from "next/link";
import { db } from "@/lib/db";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AffiliatePartnerScript } from "@/components/AffiliatePartnerScript";
import { CookieConsent } from "@/components/CookieConsent";
import { SignupPrompts } from "@/components/SignupPrompts";
import { leadMagnetActive } from "@/lib/leadMagnet";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [categories, demoCount, announcement] = await Promise.all([
    db.category.findMany({ where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    db.deal.count({ where: { isDemo: true } }),
    getSetting("site.announcement"),
  ]);
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      {process.env.DEMO_MODE !== "false" && demoCount > 0 && (
        <div className="demo-banner" role="note">
          <strong>Demo preview.</strong> Deals marked &ldquo;Demo data&rdquo; are sample records for testing. Their codes are placeholders, not real offers. Connect an affiliate network to show live promotions.
        </div>
      )}
      <div className="topbar">
        <div className="container">
          <span>{announcement || "We may earn a commission when you shop through our links. It never changes your price."}</span>
          <Link href="/affiliate-disclosure" className="nowrap">How we make money</Link>
        </div>
      </div>
      <Header />
      <main id="main">{children}</main>
      <Footer categories={categories} />
      <CookieConsent />
      <AffiliatePartnerScript />
      <SignupPrompts leadActive={leadMagnetActive()} />
    </>
  );
}
