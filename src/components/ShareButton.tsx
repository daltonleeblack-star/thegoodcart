"use client";
import { useState } from "react";
import { Icon } from "./Icon";

export function ShareButton({ title, url }: { title: string; url: string }) {
  const [done, setDone] = useState(false);
  async function share() {
    const full = new URL(url, location.origin).toString();
    if (navigator.share) { try { await navigator.share({ title, url: full }); return; } catch { /* cancelled */ } }
    await navigator.clipboard.writeText(full).catch(() => {});
    setDone(true); setTimeout(() => setDone(false), 2000);
  }
  const enc = encodeURIComponent;
  return (
    <div className="row">
      <button type="button" className="btn btn-outline btn-sm" onClick={share}><Icon name="share" size={15} /> {done ? "Link copied" : "Share"}</button>
      <a className="btn btn-ghost btn-sm" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <a className="btn btn-ghost btn-sm" href={`https://pinterest.com/pin/create/button/?url=${enc(url)}&description=${enc(title)}`} target="_blank" rel="noopener noreferrer">Pinterest</a>
      <a className="btn btn-ghost btn-sm" href={`mailto:?subject=${enc(title)}&body=${enc(url)}`}>Email</a>
    </div>
  );
}
