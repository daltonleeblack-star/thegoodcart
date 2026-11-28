"use client";
import { useState } from "react";

export function ReportForm({ dealId }: { dealId: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await fetch(`/api/deals/${dealId}/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: fd.get("kind"), comment: fd.get("comment") }) }).catch(() => {});
    setDone(true);
  }
  if (done) return <p className="small" role="status" style={{ color: "var(--ok)" }}>Thanks for letting us know. Our team will re-check this offer.</p>;
  if (!open) return <button type="button" className="link-btn small" onClick={() => setOpen(true)}>Report a problem with this deal</button>;
  return (
    <form onSubmit={submit} className="surface" style={{ padding: 16 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label">What happened?</legend>
        {[["EXPIRED", "The offer has expired"], ["DID_NOT_WORK", "The code didn't work"], ["OTHER", "Something else"]].map(([v, l], i) => (
          <label key={v} className="check mb-1"><input type="radio" name="kind" value={v} defaultChecked={i === 0} /> {l}</label>
        ))}
      </fieldset>
      <label className="label mt-1" htmlFor="rep-comment">Details (optional)</label>
      <textarea id="rep-comment" name="comment" className="textarea" maxLength={500} style={{ minHeight: 80 }} />
      <div className="row mt-1"><button className="btn btn-primary btn-sm" type="submit">Send report</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
