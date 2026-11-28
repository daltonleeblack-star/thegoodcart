import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SavedClient } from "./SavedClient";

export const metadata: Metadata = { title: "Saved Deals & Favorite Stores", robots: { index: false } };

export default function SavedPage() {
  return (
    <>
      <header className="page-head"><div className="container">
        <Breadcrumbs items={[{ name: "Saved", href: "/saved" }]} />
        <span className="eyebrow">Your cart of finds</span>
        <h1>Saved & favorites</h1>
        <p className="lede mt-2">Saved on this device, no account needed. <a href="/account">Create a free account</a> to keep them across devices.</p>
      </div></header>
      <section className="section-tight"><div className="container"><SavedClient /></div></section>
    </>
  );
}
