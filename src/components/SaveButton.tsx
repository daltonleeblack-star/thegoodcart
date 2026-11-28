"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

/** Saved deals and favorite retailers live in the browser (no account needed) and sync to an account when signed in. */
const KEY = { deal: "gc_saved_deals", retailer: "gc_fav_retailers" } as const;
export function readList(kind: "deal" | "retailer"): string[] {
  try { return JSON.parse(localStorage.getItem(KEY[kind]) || "[]"); } catch { return []; }
}
function writeList(kind: "deal" | "retailer", ids: string[]) {
  try { localStorage.setItem(KEY[kind], JSON.stringify(ids.slice(0, 200))); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event("gc-saved-change"));
}

export function SaveButton({ kind, id, label, withText }: { kind: "deal" | "retailer"; id: string; label: string; withText?: boolean }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(readList(kind).includes(id));
    sync(); window.addEventListener("gc-saved-change", sync);
    return () => window.removeEventListener("gc-saved-change", sync);
  }, [kind, id]);
  function toggle() {
    const list = readList(kind);
    const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
    writeList(kind, next);
    fetch("/api/account/saved", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: kind.toUpperCase(), id, saved: next.includes(id) }) }).catch(() => {});
  }
  const text = kind === "deal" ? (saved ? "Saved" : "Save deal") : (saved ? "Favorite" : "Add to favorites");
  return withText ? (
    <button type="button" className="btn btn-outline btn-sm" onClick={toggle} aria-pressed={saved}>
      <Icon name="heart" size={16} /> {text}
    </button>
  ) : (
    <button type="button" className="icon-btn" onClick={toggle} aria-pressed={saved} aria-label={`${saved ? "Remove" : "Save"} ${label}`} title={text} style={{ width: 36, height: 36, color: saved ? "var(--brass)" : undefined }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 10c0 5.65-7 10-7 10Z" /></svg>
    </button>
  );
}
