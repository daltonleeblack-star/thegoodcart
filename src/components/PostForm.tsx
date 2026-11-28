"use client";
import { useState } from "react";

/** Generic JSON form submit with honeypot + inline status. */
export function PostForm({ endpoint, children, submitLabel, successMessage }: { endpoint: string; children: React.ReactNode; submitLabel: string; successMessage: string }) {
  const [state, setState] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [err, setErr] = useState("");
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) setState("ok");
    else { setState("err"); setErr((await res?.json().catch(() => ({})))?.error ?? "Something went wrong. Please try again."); }
  }
  if (state === "ok") return <div className="surface" style={{ padding: 24 }} role="status"><h2 style={{ fontSize: "1.4rem" }}>Thank you</h2><p className="mb-0 mt-1">{successMessage}</p></div>;
  return (
    <form onSubmit={onSubmit}>
      {children}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      <button className="btn btn-primary" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : submitLabel}</button>
      {state === "err" && <p className="form-msg err" role="alert">{err}</p>}
    </form>
  );
}
