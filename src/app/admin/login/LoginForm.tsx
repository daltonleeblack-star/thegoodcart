"use client";
import { useActionState } from "react";
import { adminLogin } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(adminLogin, {} as { error?: string });
  return (
    <form action={action}>
      <div className="field"><label className="label" htmlFor="e">Email</label><input id="e" name="email" type="email" className="input" required autoComplete="username" /></div>
      <div className="field"><label className="label" htmlFor="p">Password</label><input id="p" name="password" type="password" className="input" required autoComplete="current-password" /></div>
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      {state.error && <p className="form-msg err" role="alert">{state.error}</p>}
    </form>
  );
}
