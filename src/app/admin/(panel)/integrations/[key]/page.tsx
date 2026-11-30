import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { formatDate, siteUrl } from "@/lib/utils";
import { CONNECTORS } from "@/lib/affiliate/registry";
import { ML_KEY, mlConfigured, mlSettings } from "@/lib/email/mailerlite";
import { NEWSLETTERS } from "@/lib/constants";
import { Check, Text } from "../../../_ui";
import { disconnect, mlSaveSender, mlSetup, mlTest, importNow, runTest, saveCreds, saveIntegrationSettings, syncAdvertisers, uploadFeed } from "../actions";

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

  if (key === ML_KEY) {
    const s = await mlSettings();
    const configured = mlConfigured();
    return (
      <>{head}
        <div className="split">
          <div className="stack">
            <div className="card">
              <h2>1. API token</h2>
              {configured ? <p className="small">MAILERLITE_API_KEY is set in the server environment. It never leaves the server.</p> : <p className="small">Create a token in MailerLite → Integrations → MailerLite API, then add it to the server environment as <code>MAILERLITE_API_KEY</code> (in Vercel, mark it Sensitive) and redeploy.</p>}
            </div>
            <div className="card">
              <h2>2. Test the connection</h2>
              <p className="small mb-2">{integ.status === "CONNECTED" ? "Connected. MailerLite accepted the token on the last test." : integ.lastError ?? "Checks the token with a read-only request. Signups only sync after this passes."}</p>
              <form action={mlTest}><button className="btn btn-primary btn-sm" disabled={!configured}>{integ.status === "CONNECTED" ? "Test again" : "Test connection"}</button></form>
            </div>
            <div className="card">
              <h2>3. Groups & interests</h2>
              <p className="small mb-1">Each newsletter is a MailerLite group. The Weekly Cart uses <code>MAILERLITE_GROUP_ID</code> when it&apos;s set. Setup creates or reuses the others, plus an Interests field that holds each subscriber&apos;s chosen interests.</p>
              <ul className="small mb-2">{Object.entries(NEWSLETTERS).map(([k, n]) => <li key={k}>{n.name}: {s.groupIds?.[k] ? <code>{s.groupIds[k]}</code> : <span className="muted">not set up</span>}</li>)}<li>Interests field: {s.interestsField ? <code>{s.interestsField}</code> : <span className="muted">not set up</span>}</li></ul>
              <form action={mlSetup}><button className="btn btn-outline btn-sm" disabled={integ.status !== "CONNECTED"}>Set up groups</button></form>
            </div>
            <div className="card">
              <h2>4. Sender</h2>
              <form action={mlSaveSender}><div className="form-grid"><Text name="fromName" label="From name" value={s.fromName ?? "The Good Cart"} /><Text name="fromEmail" label="From email" type="email" value={s.fromEmail} hint="Must be a verified sender in MailerLite." /><Text name="replyTo" label="Reply-to" type="email" value={s.replyTo} /></div><button className="btn btn-outline btn-sm">Save sender</button></form>
            </div>
          </div>
          <aside className="stack">
            <div className="card"><h2>How sending works</h2><p className="small">The weekly job prepares a draft here for approval. Approving lets you create a <strong>draft</strong> campaign in MailerLite. On MailerLite&apos;s free plan the email body is built in MailerLite&apos;s editor, because custom HTML needs a paid plan. Scheduling is off until the owner enables it in Settings, and nothing is ever sent without someone pressing schedule.</p></div>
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
