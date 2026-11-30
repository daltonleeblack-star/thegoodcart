"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NewsletterForm } from "./NewsletterForm";
import { LEAD_MAGNET } from "@/lib/leadMagnet";
import { hideFor, isHidden, isSubscribed } from "@/lib/signupPrefs";

const POPUP_KEY = "gc_popup_hide";
const BAR_KEY = "gc_bar_hide";
const SEEN_KEY = "gc_popup_seen"; // once per visit
const NO_PROMPT_PATHS = ["/newsletter", "/free", "/account", "/privacy", "/terms", "/cookies", "/affiliate-disclosure", "/contact"];
const DESKTOP = "(min-width: 861px)";

function consentAnswered() { return document.cookie.includes("gc_consent="); }
function seenThisVisit() { try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } }
function markSeen() { try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* storage blocked */ } }

/**
 * One gentle signup popup on desktop (exit intent or halfway down a page, never in the first 15 seconds)
 * and a slim dismissible bar on phones. Both stay away from signup pages, wait until the cookie
 * banner has been answered, and back off after a dismissal or a signup.
 */
export function SignupPrompts({ leadActive }: { leadActive: boolean }) {
  const pathname = usePathname() || "/";
  const [popup, setPopup] = useState(false);
  const [bar, setBar] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const excluded = NO_PROMPT_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Desktop popup
  useEffect(() => {
    if (excluded || !window.matchMedia(DESKTOP).matches) return;
    if (isSubscribed() || isHidden(POPUP_KEY) || seenThisVisit()) return;
    const armedAt = Date.now() + 15_000;
    const open = () => {
      if (Date.now() < armedAt || !consentAnswered() || seenThisVisit()) return;
      markSeen();
      setPopup(true);
      cleanup();
    };
    const onLeave = (e: MouseEvent) => { if (e.clientY <= 0 && !e.relatedTarget) open(); };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= 0.5) open();
    };
    function cleanup() {
      document.removeEventListener("mouseout", onLeave);
      window.removeEventListener("scroll", onScroll);
    }
    document.addEventListener("mouseout", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    return cleanup;
  }, [excluded]);

  // Mobile bar
  useEffect(() => {
    if (excluded || window.matchMedia(DESKTOP).matches) return;
    if (isSubscribed() || isHidden(BAR_KEY)) return;
    const onScroll = () => {
      if (window.scrollY > 500 && consentAnswered()) { setBar(true); window.removeEventListener("scroll", onScroll); }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [excluded]);

  // Popup keyboard handling: focus the email field, Esc closes.
  useEffect(() => {
    if (!popup) return;
    dialogRef.current?.querySelector<HTMLInputElement>("input[type=email]")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closePopup(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [popup]);

  function closePopup() { hideFor(POPUP_KEY, 14); setPopup(false); }
  function closeBar() { hideFor(BAR_KEY, 7); setBar(false); }

  if (excluded) return null;

  return (
    <>
      {popup && (
        <div className="signup-overlay" onClick={(e) => { if (e.target === e.currentTarget) closePopup(); }}>
          <div className="signup-popup" role="dialog" aria-modal="true" aria-labelledby="signup-popup-title" ref={dialogRef}>
            <button type="button" className="signup-close" aria-label="Close" onClick={closePopup}>×</button>
            <span className="eyebrow" style={{ color: "var(--brass)" }}>{leadActive ? "Free gift list" : "The Weekly Cart"}</span>
            <h2 id="signup-popup-title">{leadActive ? LEAD_MAGNET.title : "The week's best deals, in one email"}</h2>
            <p className="muted small">
              {leadActive
                ? "Gift ideas that can still arrive in time, plus The Weekly Cart every Monday. Free, and you can unsubscribe anytime."
                : "One email a week with the deals worth your time. Free, and you can unsubscribe anytime."}
            </p>
            <NewsletterForm
              source={leadActive ? `${LEAD_MAGNET.source}:popup` : "popup"}
              compact
              showInterests={false}
              dark
              buttonLabel={leadActive ? "Send me the list" : "Sign me up"}
              success={leadActive ? { href: LEAD_MAGNET.listHref, label: "Open the gift list" } : undefined}
            />
          </div>
        </div>
      )}
      {bar && !popup && (
        <div className="signup-bar" role="region" aria-label="Newsletter signup">
          <Link href={leadActive ? LEAD_MAGNET.href : "/newsletter"} className="signup-bar-link" onClick={() => hideFor(BAR_KEY, 7)}>
            <strong>{leadActive ? "Free: Gifts Under $50" : "Get The Weekly Cart"}</strong>
            <span>{leadActive ? "Get the list →" : "Free, weekly →"}</span>
          </Link>
          <button type="button" className="signup-close" aria-label="Dismiss" onClick={closeBar}>×</button>
        </div>
      )}
    </>
  );
}
