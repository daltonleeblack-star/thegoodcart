"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { readList } from "@/components/SaveButton";

type Item = { id: string; slug: string; title: string; savings: string; retailer: string; retailerSlug: string; code: string | null; active: boolean; endsAt: string | null };
type Store = { id: string; slug: string; name: string; deals: number };

export function SavedClient() {
  const [data, setData] = useState<{ saved: Item[]; recent: Item[]; stores: Store[] } | null>(null);
  useEffect(() => {
    const load = async () => {
      let recent: string[] = [];
      try { recent = JSON.parse(localStorage.getItem("gc_recent") || "[]"); } catch {}
      const res = await fetch("/api/saved", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deals: readList("deal"), retailers: readList("retailer"), recent }) });
      setData(await res.json());
    };
    load(); window.addEventListener("gc-saved-change", load);
    return () => window.removeEventListener("gc-saved-change", load);
  }, []);
  if (!data) return <p className="muted">Loading your saved items…</p>;
  const Row = ({ d }: { d: Item }) => (
    <div className="list-row">
      <div className="grow">
        <div className="small muted">{d.retailer}</div>
        <Link href={`/deal/${d.slug}`} style={{ fontWeight: 500 }}>{d.savings}: {d.title}</Link>
        {!d.active && <span className="badge badge-alert" style={{ marginLeft: 8 }}>Ended</span>}
      </div>
      {d.active && <a className="btn btn-primary btn-sm" href={`/go/${d.id}?src=saved`} target="_blank" rel="nofollow sponsored noopener">Get deal</a>}
    </div>
  );
  return (
    <div className="grid grid-2" style={{ alignItems: "start" }}>
      <div className="surface" style={{ padding: 20 }}>
        <h2 style={{ fontSize: "1.3rem" }} className="mb-1">Saved deals</h2>
        {data.saved.length ? data.saved.map((d) => <Row key={d.id} d={d} />) : <p className="small muted">Tap the heart on any deal to save it here.</p>}
      </div>
      <div className="stack">
        <div className="surface" style={{ padding: 20 }}>
          <h2 style={{ fontSize: "1.3rem" }} className="mb-1">Favorite stores</h2>
          {data.stores.length ? data.stores.map((s) => <div key={s.id} className="list-row"><Link className="grow" href={`/retailers/${s.slug}`} style={{ fontWeight: 500 }}>{s.name}</Link><span className="small muted">{s.deals} active</span></div>) : <p className="small muted">Add stores to your favorites from any retailer page.</p>}
        </div>
        <div className="surface" style={{ padding: 20 }}>
          <h2 style={{ fontSize: "1.3rem" }} className="mb-1">Recently viewed</h2>
          {data.recent.length ? data.recent.slice(0, 8).map((d) => <Row key={d.id} d={d} />) : <p className="small muted">Deals you open will show up here.</p>}
        </div>
      </div>
    </div>
  );
}
