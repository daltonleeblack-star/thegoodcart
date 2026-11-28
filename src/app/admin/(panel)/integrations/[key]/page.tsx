import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { formatDate, siteUrl } from "@/lib/utils";
import { CONNECTORS } from "@/lib/affiliate/registry";
import { CC_REDIRECT_PATH, ccConfigured, type CcSettings } from "@/lib/email/constantContact";
import { NEWSLETTERS } from "@/lib/constants";
import { Check, Text } from "../../../_ui";
import { ccSaveSender, ccSetup, disconnect, importNow, runTest, saveCreds, saveIntegrationSettings, syncAdvertisers, uploadFeed } from "../actions";

export default async function IntegrationDetail({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("integrations:manage");
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const integ = await db.integration.findUnique({ where: { key } });
  if (!integ) notFound();
  const c = CONNECTORS[key];
  const settings = parseJson<Record<string, string>>(integ.settings, {});
  const Hidden = () => <input type="hidden" name="key" value={key} />;
  const head = (
    <>
      <div className="admin-top"><div><Link href="/admin/integrations" className="small">← Integrations</Link><h1>{integ.name}</h1><p className="sub"><span className={`status ${integ.status}`}>{integ.status.replace("_", " ")}</span> {integ.lastTestedAt ? `· last test ${formatDate(integ.lastTestedAt)} ${integ.lastTestOk ? "passed" : "failed"}` : "· never tested"}</p></div>{c && <a className="btn btn-outline btn-sm" href={c.docsUrl} target="_blank" rel="noopener noreferrer">API docs ↗</a>}</div>
      {sp.msg && <div className="notice ok" role="status">{sp.msg}</div>}
      {sp.error && <div className="notice err" role="alert">{sp.error}</div>}
    </>
  );

  if (key === "constant_contact") {
    const s = settings as unknown as CcSettings;
    return (
      <>{head}
        <div className="split">
          <div className="stack">
            <div className="card">
              <h2>1. App credentials</h2>
              {ccConfigured() ? <p className="small">Client ID and secret are set in the server environment.</p> : <p className="small">Set <code>CONSTANT_CONTACT_CLIENT_ID</code> and <code>CONSTANT_CONTACT_CLIENT_SECRET</code> in the server environment. Create the app at developer.constantcontact.com and add this redirect URI:</p>}
              <pre className="log">{siteUrl(CC_REDIRECT_PATH)}</pre>
            </div>
            <div className="card">
              <h2>2. Connect your account</h2>
              <p className="small mb-2">{integ.status === "CONNECTED" ? "Connected. Tokens are stored encrypted and refresh automatically." : "Sign in to Constant Contact and approve access to contacts and campaigns."}</p>
              {ccConfigured() ? <a className="btn btn-primary btn-sm" href="/api/integrations/constant-contact/connect">{integ.status === "CONNECTED" ? "Reconnect" : "Connect Constant Contact"}</a> : <button className="btn btn-primary btn-sm" disabled>Add app credentials first</button>}
            </div>
            <div className="card">
              <h2>3. Lists & interest tags</h2>
              <p className="small mb-1">Creates one list per newsletter and one tag per shopper interest, or reuses ones that already exist.</p>
              <ul className="small mb-2">{Object.entries(NEWSLETTERS).map(([k, n]) => <li key={k}>{n.name}: {s.listIds?.[k] ? <code>{s.listIds[k].slice(0, 8)}…</code> : <span className="muted">not set up</span>}</li>)}</ul>
              <form action={ccSetup}><button className="btn btn-outline btn-sm" disabled={integ.status !== "CONNECTED"}>Set up lists & tags</button></form>
            </div>
            <div className="card">
              <h2>4. Sender</h2>
              <form action={ccSaveSender}><div className="form-grid"><Text name="fromName" label="From name" value={s.fromName ?? "The Good Cart"} /><Text name="fromEmail" label="From email" type="email" value={s.fromEmail} hint="Must be a verified address in your Constant Contact account." /><Text name="replyTo" label="Reply-to" type="email" value={s.replyTo} /></div><button className="btn btn-outline btn-sm">Save sender</button></form>
            </div>
          </div>
          <aside className="stack">
            <div className="card"><h2>How sending works</h2><p className="small">The weekly job prepares a draft here for approval. Approving creates a <strong>draft</strong> campaign in Constant Contact. Scheduling is off until the owner enables it in Settings, and nothing is ever sent without someone pressing schedule.</p></div>
            {integ.encryptedCredentials && <div className="card"><h2>Disconnect</h2><form action={disconnect} className="row"><Hidden /><input name="confirm" className="input" placeholder="Type DISCONNECT" style={{ maxWidth: 170 }} /><button className="btn btn-danger btn-sm">Disconnect</button></form></div>}
          </aside>
        </div>
      </>
    );
  }
  if (!c) notFound();
  const recent = await db.activityLog.findMany({ where: { action: { startsWith: "integration." }, summary: { contains: integ.name } }, orderBy: { createdAt: "desc" }, take: 8 });
  return (
    <>{head}
      <div className="split">
        <div className="stack">
          <div className="card">
            <h2>Credentials</h2>
            {integ.credentialHint && <p className="small muted mb-2">Stored: {integ.credentialHint}</p>}
            <form action={saveCreds} autoComplete="off"><Hidden />
              <div className="form-grid">{c.credentialFields.map((f) => <Text key={f.name} name={`cred.${f.name}`} label={`${f.label}${f.required ? " *" : ""}`} type={f.secret ? "password" : "text"} placeholder={f.secret && integ.credentialHint ? "Leave blank to keep the saved value" : undefined} hint={f.help} />)}</div>
              <div className="form-actions"><button className="btn btn-primary btn-sm">Save credentials</button><span className="hint">Encrypted with AES-256-GCM. Never shown again or sent to the browser.</span></div>
            </form>
            <form action={runTest} className="mt-2"><Hidden /><button className="btn btn-outline btn-sm" disabled={integ.status === "NOT_CONFIGURED" && c.credentialFields.some((f) => f.required)}>Test connection</button></form>
          </div>
          <div className="card">
            <h2>Import rules</h2>
            <form action={saveIntegrationSettings}><Hidden />
              {(c.settingFields ?? []).length > 0 && <div className="form-grid">{c.settingFields!.map((f) => <Text key={f.name} name={`set.${f.name}`} label={f.label} value={settings[f.name]} placeholder={f.placeholder} hint={f.help} />)}</div>}
              <div className="field"><span className="label">Publishing</span>
                <label className="check"><input type="radio" name="publishMode" value="MANUAL_REVIEW" defaultChecked={integ.publishMode !== "AUTO_PUBLISH"} /> New deals wait in the review queue</label>
                <label className="check"><input type="radio" name="publishMode" value="AUTO_PUBLISH" defaultChecked={integ.publishMode === "AUTO_PUBLISH"} /> Auto-publish clean deals (requires “trusted” below; flagged deals still wait)</label></div>
              <div className="checks">
                <Check name="isTrusted" label="Trusted source" checked={integ.isTrusted} />
                <Check name="autoUpdateApproved" label="Apply updates to live deals automatically" checked={integ.autoUpdateApproved} />
                <Check name="isEnabled" label={`Run scheduled imports${integ.status === "CONNECTED" ? "" : " (test first)"}`} checked={integ.isEnabled} />
              </div>
              <button className="btn btn-outline btn-sm">Save rules</button>
            </form>
          </div>
          <div className="card">
            <h2>Run now</h2>
            <div className="row">
              {c.capabilities.promotions && <form action={importNow}><Hidden /><button className="btn btn-outline btn-sm" disabled={integ.status !== "CONNECTED"}>Import promotions</button></form>}
              {c.capabilities.advertisers && <form action={syncAdvertisers}><Hidden /><button className="btn btn-outline btn-sm" disabled={integ.status !== "CONNECTED"}>Sync advertisers</button></form>}
            </div>
            {key === "direct" && <form action={uploadFeed} encType="multipart/form-data" className="mt-2"><Hidden /><label className="label" htmlFor="feedfile">Upload a CSV or JSON file of offers</label><div className="row"><input id="feedfile" type="file" name="file" accept=".csv,.json,text/csv,application/json" className="input" style={{ maxWidth: 320 }} /><button className="btn btn-outline btn-sm">Upload & import</button></div><p className="hint">Same columns as the feed (see setup notes). Imports follow the rules above, so uploads land in review unless this source is trusted.</p></form>}
          </div>
        </div>
        <aside className="stack">
          <div className="card"><h2>Setup notes</h2><ul className="small" style={{ paddingLeft: 18, display: "grid", gap: 6 }}>{c.setupNotes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            <p className="small mt-2">Supports: {Object.entries(c.capabilities).filter(([, v]) => v).map(([k]) => k).join(", ")}.</p></div>
          {integ.lastError && <div className="card"><h2>Last error</h2><pre className="log">{integ.lastError}</pre></div>}
          <div className="card"><h2>Recent activity</h2>{recent.length ? <ul className="small" style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>{recent.map((r) => <li key={r.id}>{formatDate(r.createdAt)} · {r.summary}</li>)}</ul> : <p className="small muted">Nothing yet.</p>}</div>
          {integ.encryptedCredentials && <div className="card"><h2>Disconnect</h2><form action={disconnect} className="row"><Hidden /><input name="confirm" className="input" placeholder="Type DISCONNECT" style={{ maxWidth: 170 }} /><button className="btn btn-danger btn-sm">Disconnect</button></form></div>}
        </aside>
      </div>
    </>
  );
}
