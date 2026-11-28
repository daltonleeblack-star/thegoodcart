"use client";
import { useActionState } from "react";
import { register, signIn, type AuthState } from "./actions";

export function AuthForms() {
  const [inState, inAction, inPending] = useActionState<AuthState, FormData>(signIn, {});
  const [upState, upAction, upPending] = useActionState<AuthState, FormData>(register, {});
  return (
    <div className="grid grid-2" style={{ alignItems: "start" }}>
      <form action={inAction} className="surface" style={{ padding: 24 }}>
        <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Sign in</h2>
        <div className="field"><label className="label" htmlFor="li-e">Email</label><input id="li-e" className="input" name="email" type="email" required autoComplete="email" /></div>
        <div className="field"><label className="label" htmlFor="li-p">Password</label><input id="li-p" className="input" name="password" type="password" required autoComplete="current-password" /></div>
        <button className="btn btn-primary" disabled={inPending}>{inPending ? "Signing in…" : "Sign in"}</button>
        {inState.error && <p className="form-msg err" role="alert">{inState.error}</p>}
      </form>
      <form action={upAction} className="surface" style={{ padding: 24 }}>
        <h2 style={{ fontSize: "1.4rem" }} className="mb-2">Create a free account</h2>
        <p className="small muted">Optional. Keeps your saved deals and favorite stores across devices.</p>
        <div className="field"><label className="label" htmlFor="r-n">First name (optional)</label><input id="r-n" className="input" name="name" autoComplete="given-name" /></div>
        <div className="field"><label className="label" htmlFor="r-e">Email</label><input id="r-e" className="input" name="email" type="email" required autoComplete="email" /></div>
        <div className="field"><label className="label" htmlFor="r-p">Password</label><input id="r-p" className="input" name="password" type="password" required minLength={10} autoComplete="new-password" /><p className="help">At least 10 characters.</p></div>
        <button className="btn btn-primary" disabled={upPending}>{upPending ? "Creating…" : "Create account"}</button>
        {upState.error && <p className="form-msg err" role="alert">{upState.error}</p>}
      </form>
    </div>
  );
}
