"use client";
import { useState } from "react";
import Link from "next/link";
import { INTERESTS } from "@/lib/constants";
import { markSubscribed } from "@/lib/signupPrefs";

export function NewsletterForm({ source, compact, defaultInterests = [], showInterests = true, dark, buttonLabel = "Sign me up", success }: { source: string; compact?: boolean; defaultInterests?: string[]; showInterests?: boolean; dark?: boolean; buttonLabel?: string; success?: { href: string; label: string } }) {
  const [state, setState] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending");
    const res = await fetch("/api/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: fd.get("email"), firstName: fd.get("firstName"), consent: fd.get("consent") === "on", interests: fd.getAll("interests"), newsletters: fd.getAll("newsletters"), source, website: fd.get("website") }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) { markSubscribed(); setState("ok"); setMsg(json.message || "You're on the list. Watch your inbox for The Weekly Cart."); }
    else { setState("err"); setMsg(json.error || "Something went wrong. Please try again."); }
  }

  if (state === "ok") return (
    <div role="status">
      <p className="form-msg ok">{msg}</p>
      {success && <Link href={success.href} className={`btn ${dark ? "btn-light" : "btn-primary"} mt-2`}>{success.label}</Link>}
    </div>
  );
  const uid = source.replace(/[^a-z0-9]/gi, "");
  return (
    <form onSubmit={onSubmit} noValidate={false}>
      <div style={{ display: "grid", gridTemplateColumns: compact ? "1fr" : "1fr 1fr", gap: 10 }}>
        <div><label className="sr-only" htmlFor={`nf-email-${uid}`}>Email address</label><input id={`nf-email-${uid}`} className="input" name="email" type="email" required placeholder="Email address" autoComplete="email" /></div>
        {!compact && <div><label className="sr-only" htmlFor={`nf-name-${uid}`}>First name (optional)</label><input id={`nf-name-${uid}`} className="input" name="firstName" placeholder="First name (optional)" autoComplete="given-name" /></div>}
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      <input type="hidden" name="newsletters" value="WEEKLY_CART" />
      {!showInterests && defaultInterests.map((i) => <input key={i} type="hidden" name="interests" value={i} />)}
      {showInterests && (
        <fieldset style={{ border: 0, padding: 0, margin: "14px 0 0" }}>
          <legend className="small" style={{ marginBottom: 8, opacity: .85 }}>What do you shop for? (optional)</legend>
          <div className="chips">
            {INTERESTS.map((i) => (
              <label key={i} className="chip"><input type="checkbox" name="interests" value={i} defaultChecked={defaultInterests.includes(i)} />{i}</label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="check mt-2"><input type="checkbox" name="consent" required /> <span>Yes, email me The Weekly Cart and deal alerts from The Good Cart. Unsubscribe anytime. See our <a href="/privacy">Privacy Policy</a>.</span></label>
      <button className={`btn ${dark ? "btn-light" : "btn-primary"} mt-2`} type="submit" disabled={state === "sending"}>{state === "sending" ? "Signing you up…" : buttonLabel}</button>
      {state === "err" && <p className="form-msg err" role="alert">{msg}</p>}
    </form>
  );
}
