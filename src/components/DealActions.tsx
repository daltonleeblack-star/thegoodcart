"use client";
import { useState } from "react";
import { Icon } from "./Icon";

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}

export function DealActions({ id, code, retailer, source, large }: { id: string; code: string | null; retailer: string; source?: string; large?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [voted, setVoted] = useState<null | "yes" | "no">(null);
  const href = `/go/${id}${source ? `?src=${encodeURIComponent(source)}` : ""}`;

  async function onCopy() {
    if (!code) return;
    const ok = await copyText(code);
    setCopied(ok);
    fetch(`/api/deals/${id}/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "copy" }), keepalive: true }).catch(() => {});
  }
  async function vote(worked: boolean) {
    setVoted(worked ? "yes" : "no");
    fetch(`/api/deals/${id}/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: worked ? "WORKED" : "DID_NOT_WORK" }) }).catch(() => {});
  }

  return (
    <div className="actions">
      {code && (
        <div className={`code-box ${copied ? "copied" : ""}`}>
          <code aria-label={`Promo code ${code}`}>{code}</code>
          <button type="button" onClick={onCopy} aria-live="polite">{copied ? <><Icon name="check" size={14} /> Copied</> : "Copy code"}</button>
        </div>
      )}
      {copied && <div className="copied-note" role="status"><Icon name="check" size={14} /> Code copied. Paste it at checkout on {retailer}.</div>}
      <a className={`btn ${code && !copied ? "btn-outline" : "btn-primary"} btn-block ${large ? "" : "btn-sm"}`} href={href} target="_blank" rel="nofollow sponsored noopener" data-deal={id}>
        {code ? (copied ? `Go to ${retailer}` : "Get deal") : `Get deal at ${retailer}`} <Icon name="external" size={15} />
      </a>
      {copied && (
        <div className="feedback-row">
          {voted ? <span>Thanks. That helps other shoppers.</span> : <>
            <span>Did the code work?</span>
            <button type="button" onClick={() => vote(true)}>Yes</button>
            <button type="button" onClick={() => vote(false)}>No</button>
          </>}
        </div>
      )}
    </div>
  );
}
