"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** First-party page view beacon (no third-party scripts). Visitor ids are only set with analytics consent. */
export function Tracker({ pageType, entityId }: { pageType?: string; entityId?: string }) {
  const path = usePathname();
  useEffect(() => {
    const body = JSON.stringify({ path, pageType, entityId, referrer: document.referrer || null, search: location.search });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track/pageview", new Blob([body], { type: "application/json" }));
    else fetch("/api/track/pageview", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  }, [path, pageType, entityId]);
  return null;
}

/** Remembers recently viewed deals locally for the Saved page. */
export function RecentlyViewed({ id }: { id: string }) {
  useEffect(() => {
    try {
      const list: string[] = JSON.parse(localStorage.getItem("gc_recent") || "[]");
      localStorage.setItem("gc_recent", JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 24)));
    } catch { /* ignore */ }
  }, [id]);
  return null;
}
