import { NewsletterForm } from "./NewsletterForm";

export function NewsletterBlock({ source, title = "Get The Weekly Cart", copy, interests }: { source: string; title?: string; copy?: string; interests?: string[] }) {
  return (
    <section className="newsletter-block" aria-labelledby={`nl-${source}`}>
      <div className="rings" style={{ width: 420, height: 420, right: -160, top: -160 }} />
      <div className="rings" style={{ width: 300, height: 300, right: -100, top: -100 }} />
      <div>
        <span className="eyebrow" style={{ color: "var(--brass)" }}>The Weekly Cart</span>
        <h2 id={`nl-${source}`}>{title}</h2>
        <hr className="rule" />
        <p className="muted">{copy ?? "One thoughtful email a week with the best verified codes, new finds and the sales worth knowing about. No clutter, no daily blasts."}</p>
      </div>
      <NewsletterForm source={source} defaultInterests={interests} dark />
    </section>
  );
}

export function NewsletterInline({ source, title, interests }: { source: string; title: string; interests?: string[] }) {
  return (
    <div className="newsletter-inline">
      <span className="eyebrow">Newsletter</span>
      <h3 className="mb-1">{title}</h3>
      <p className="small muted">The best deals, once a week. Unsubscribe anytime.</p>
      <NewsletterForm source={source} compact showInterests={false} defaultInterests={interests} />
    </div>
  );
}
