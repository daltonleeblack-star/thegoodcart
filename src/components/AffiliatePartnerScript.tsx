"use client";
import { useEffect } from "react";

/**
 * Skimlinks publisher script. Loads only after the visitor chooses "Accept" in the cookie banner
 * (gc_consent=all), because Skimlinks is a third-party service that can set its own cookies.
 * Publisher ID 314413X1803217 only works on shopgoodcart.com; NEXT_PUBLIC_SKIMLINKS_ID can override it.
 */
const SKIMLINKS_ID = process.env.NEXT_PUBLIC_SKIMLINKS_ID ?? "314413X1803217";

function load() {
  if (!SKIMLINKS_ID || document.getElementById("skimlinks-js")) return;
  if (!document.cookie.split("; ").includes("gc_consent=all")) return;
  const s = document.createElement("script");
  s.id = "skimlinks-js";
  s.async = true;
  s.src = `https://s.skimresources.com/js/${encodeURIComponent(SKIMLINKS_ID)}.skimlinks.js`;
  document.body.appendChild(s);
}

export function AffiliatePartnerScript() {
  useEffect(() => {
    load();
    window.addEventListener("gc-consent", load);
    return () => window.removeEventListener("gc-consent", load);
  }, []);
  return null;
}
