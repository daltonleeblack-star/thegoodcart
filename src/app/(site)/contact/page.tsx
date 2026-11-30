import type { Metadata } from "next";
import { withSeo } from "@/lib/seo";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PostForm } from "@/components/PostForm";

export async function generateMetadata(): Promise<Metadata> { return withSeo({ title: "Contact", description: "Get in touch with The Good Cart team at hello@shopgoodcart.com: questions, partnerships, corrections and privacy requests.", alternates: { canonical: "/contact" } }); }

export default function ContactPage() {
  return (
    <>
      <header className="page-head"><div className="container" style={{ maxWidth: 820 }}>
        <Breadcrumbs items={[{ name: "Contact", href: "/contact" }]} />
        <span className="eyebrow">Contact</span>
        <h1>Say hello</h1>
        <p className="lede mt-2">Questions, corrections, retailer partnerships or privacy requests. A real person reads every message. Prefer email? Write to <a href="mailto:hello@shopgoodcart.com">hello@shopgoodcart.com</a>.</p>
      </div></header>
      <section className="section-tight"><div className="container" style={{ maxWidth: 820 }}>
        <div className="surface" style={{ padding: 24 }}>
          <PostForm endpoint="/api/contact" submitLabel="Send message" successMessage="Thanks for reaching out. We'll reply as soon as we can, usually within two business days.">
            <div className="grid grid-2" style={{ gap: 14 }}>
              <div className="field"><label className="label" htmlFor="c-n">Name</label><input id="c-n" name="name" className="input" required maxLength={120} /></div>
              <div className="field"><label className="label" htmlFor="c-e">Email</label><input id="c-e" name="email" type="email" className="input" required /></div>
            </div>
            <div className="field"><label className="label" htmlFor="c-t">Topic</label>
              <select id="c-t" name="topic" className="select"><option>General question</option><option>Report a deal problem</option><option>Retailer or brand partnership</option><option>Privacy request</option><option>Press</option></select></div>
            <div className="field"><label className="label" htmlFor="c-m">Message</label><textarea id="c-m" name="message" className="textarea" required maxLength={4000} /></div>
          </PostForm>
        </div>
      </div></section>
    </>
  );
}
