import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PostForm } from "@/components/PostForm";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Submit a Deal", description: "Found a great promo code? Share it with The Good Cart. Our team reviews every submission before it goes live.", alternates: { canonical: "/submit-a-deal" } }); }

export default function SubmitPage() {
  return (
    <>
      <header className="page-head"><div className="container" style={{ maxWidth: 820 }}>
        <Breadcrumbs items={[{ name: "Submit a deal", href: "/submit-a-deal" }]} />
        <span className="eyebrow">Share a find</span>
        <h1>Submit a deal</h1>
        <p className="lede mt-2">Spotted a code or sale we&apos;re missing? Send it our way. Every submission is reviewed by a person before it appears on the site.</p>
      </div></header>
      <section className="section-tight"><div className="container" style={{ maxWidth: 820 }}>
        <div className="surface" style={{ padding: 24 }}>
          <PostForm endpoint="/api/submissions" submitLabel="Submit deal" successMessage="We've received your deal. If it checks out, you'll see it on the site soon.">
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="field"><label className="label" htmlFor="s-r">Store</label><input id="s-r" name="retailerName" className="input" required maxLength={120} /></div>
              <div className="field"><label className="label" htmlFor="s-c">Promo code (if any)</label><input id="s-c" name="code" className="input" maxLength={40} /></div>
            </div>
            <div className="field"><label className="label" htmlFor="s-d">What&apos;s the deal?</label><textarea id="s-d" name="description" className="textarea" required maxLength={1000} placeholder="e.g. 20% off sitewide, excludes sale items" /></div>
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="field"><label className="label" htmlFor="s-u">Link (optional)</label><input id="s-u" name="url" type="url" className="input" placeholder="https://" /></div>
              <div className="field"><label className="label" htmlFor="s-e">Expires (optional)</label><input id="s-e" name="expiresOn" type="date" className="input" /></div>
            </div>
            <div className="field"><label className="label" htmlFor="s-m">Your email (optional)</label><input id="s-m" name="email" type="email" className="input" /><p className="help">Only used if we have a question about your submission.</p></div>
          </PostForm>
        </div>
      </div></section>
    </>
  );
}
