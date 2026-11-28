import type { Metadata } from "next";

export const metadata: Metadata = { title: "Brand assets", robots: { index: false, follow: false } };

const LOGOS: [string, string, boolean][] = [
  ["logo-horizontal.svg", "Horizontal", false], ["logo-horizontal-reversed.svg", "Horizontal, reversed", true], ["logo-stacked.svg", "Stacked", false], ["logo-stacked-reversed.svg", "Stacked, reversed", true],
  ["mark.svg", "Icon", false], ["mark-reversed.svg", "Icon, reversed", true], ["logo-horizontal-mono-black.svg", "Mono black", false], ["logo-horizontal-mono-white.svg", "Mono white", true],
  ["favicon.svg", "Favicon", false], ["app-icon.svg", "App icon", false], ["social-avatar.svg", "Social avatar", false], ["newsletter-logo.svg", "Newsletter logo", true],
];
const COLORS = [["Deep Forest", "#1F3329", "Primary. Headers, footer, text on paper."], ["Forest", "#2E4A3D", "Buttons, links, active states."], ["Brass", "#B08D57", "Accent only: rules, the cart’s center dot, small highlights."], ["Paper", "#ECE7DC", "Backgrounds and reversed type."]];

export default function BrandPage() {
  return (
    <div className="container section stack">
      <div><p className="eyebrow">Internal</p><h1>The Good Cart brand assets</h1><p className="muted">The full guide lives in docs/BRAND_GUIDE.md. Download any file by opening it.</p></div>
      <div className="grid grid-3">{LOGOS.map(([f, l, dark]) => (
        <a key={f} href={`/brand/${f}`} className="card" style={{ background: dark ? "var(--deep-forest)" : "var(--white)", color: dark ? "var(--paper)" : undefined, textDecoration: "none", display: "grid", gap: 12, padding: 24 }}>
          <div style={{ height: 120, display: "grid", placeItems: "center" }}><img src={`/brand/${f}`} alt={l} style={{ maxHeight: 110, maxWidth: "100%" }} /></div><span className="small">{l} · {f}</span></a>))}</div>
      <h2>Color</h2>
      <div className="grid grid-4">{COLORS.map(([n, hex, use]) => <div key={hex} className="card" style={{ padding: 0, overflow: "hidden" }}><div style={{ background: hex, height: 90 }} /><div style={{ padding: 14 }}><strong>{n}</strong> <code>{hex}</code><p className="small muted">{use}</p></div></div>)}</div>
      <h2>Type</h2>
      <div className="card"><p style={{ fontFamily: "var(--font-serif)", fontSize: "2.4rem", lineHeight: 1.1 }}>Spectral for headlines and stories.</p><p style={{ fontFamily: "var(--font-sans)", fontSize: "1.05rem" }}>Space Grotesk for navigation, labels, prices, codes and interface text.</p></div>
    </div>
  );
}
