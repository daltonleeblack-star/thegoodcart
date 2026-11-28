"use client";
import { useEffect, useState } from "react";

/** Essential cookies only by default. Analytics visitor id is set only after "Accept analytics". */
export function CookieConsent() {
  const [show, setShow] = useState(false);
  useEffect(() => { setShow(!document.cookie.includes("gc_consent=")); }, []);
  function choose(value: "all" | "essential") {
    const year = 60 * 60 * 24 * 365;
    document.cookie = `gc_consent=${value}; path=/; max-age=${year}; samesite=lax`;
    if (value === "all" && !document.cookie.includes("gc_vid=")) document.cookie = `gc_vid=${crypto.randomUUID()}; path=/; max-age=${year}; samesite=lax`;
    if (value === "essential") document.cookie = "gc_vid=; path=/; max-age=0";
    setShow(false);
  }
  if (!show) return null;
  return (
    <div className="consent" role="dialog" aria-live="polite" aria-label="Cookie preferences">
      <p className="mb-1"><strong>A quick note on cookies.</strong> We use essential cookies to run the site and, with your OK, a first-party analytics cookie to understand which deals are useful. No ad tracking. <a href="/cookies">Cookie policy</a></p>
      <div className="row mt-1">
        <button className="btn btn-primary btn-sm" onClick={() => choose("all")}>Accept analytics</button>
        <button className="btn btn-outline btn-sm" onClick={() => choose("essential")}>Essential only</button>
      </div>
    </div>
  );
}
