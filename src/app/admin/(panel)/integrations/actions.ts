"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { parseJson } from "@/lib/json";
import { connectorContext, getConnector, saveCredentials, testIntegration } from "@/lib/affiliate/registry";
import { parseFeed } from "@/lib/affiliate/connectors/direct";
import { importPromotions } from "@/lib/automation/pipeline";
import { ensureGroupsAndFields, ML_KEY, mlConfigured, mlIsConnected, testConnection } from "@/lib/email/mailerlite";
import { NEWSLETTERS } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { bool, fail, refresh, str } from "../../_lib";

const back = (key: string) => `/admin/integrations/${key}`;
const msg = (key: string, m: string) => redirect(`${back(key)}?msg=${encodeURIComponent(m)}`);

export async function saveCreds(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  const c = getConnector(key);
  if (!c) fail("/admin/integrations", "Unknown integration.");
  const input = Object.fromEntries(c.credentialFields.map((f) => [f.name, String(fd.get(`cred.${f.name}`) ?? "")]));
  await saveCredentials(key, input);
  // Never log credential values, only which fields changed.
  await logActivity(user, "integration.credentials", `Updated ${c.name} credentials (${Object.entries(input).filter(([, v]) => v.trim()).map(([k]) => k).join(", ") || "no changes"})`, { entityType: "Integration" });
  msg(key, "Credentials saved and encrypted. Run a connection test to activate.");
}

export async function runTest(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  const r = await testIntegration(key);
  await logActivity(user, "integration.test", `${key} connection test ${r.ok ? "passed" : "failed"}: ${r.message}`, { entityType: "Integration" });
  r.ok ? msg(key, `Connected: ${r.message}`) : fail(back(key), `Test failed: ${r.message}`);
}

export async function saveIntegrationSettings(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  const integ = await db.integration.findUniqueOrThrow({ where: { key } });
  const c = getConnector(key);
  const settings = parseJson<Record<string, string>>(integ.settings, {});
  for (const f of c?.settingFields ?? []) { const v = str(fd, `set.${f.name}`); if (v) settings[f.name] = v; else delete settings[f.name]; }
  const wantEnabled = bool(fd, "isEnabled");
  if (wantEnabled && integ.status !== "CONNECTED") fail(back(key), "Pass a connection test before enabling scheduled imports.");
  const data = { settings: JSON.stringify(settings), isEnabled: wantEnabled, publishMode: str(fd, "publishMode") === "AUTO_PUBLISH" ? "AUTO_PUBLISH" : "MANUAL_REVIEW", isTrusted: bool(fd, "isTrusted"), autoUpdateApproved: bool(fd, "autoUpdateApproved") };
  await db.integration.update({ where: { key }, data });
  await logActivity(user, "integration.settings", `Updated ${integ.name} settings`, { entityType: "Integration", details: { before: { isEnabled: integ.isEnabled, publishMode: integ.publishMode, isTrusted: integ.isTrusted, autoUpdateApproved: integ.autoUpdateApproved }, after: data } });
  msg(key, "Settings saved.");
}

export async function importNow(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  const integ = await db.integration.findUniqueOrThrow({ where: { key } });
  const c = getConnector(key);
  if (!c?.fetchPromotions) fail(back(key), "This network doesn’t provide a promotions feed.");
  if (integ.status !== "CONNECTED") fail(back(key), "Pass a connection test first.");
  const lines: string[] = [];
  let summary = "";
  try {
    const promos = await c.fetchPromotions(await connectorContext(key, (l) => lines.push(l)));
    const stats = await importPromotions(key, promos, (l) => lines.push(l));
    await logActivity(user, "integration.import", `Manual ${integ.name} import`, { entityType: "Integration", details: { stats, log: lines.slice(-50) } });
    summary = `Import finished: ${stats.created} new (${stats.autoPublished} published, ${stats.queuedForReview} queued for review), ${stats.updated} updated, ${stats.unchanged} unchanged, ${stats.proposed} proposed, ${stats.duplicates} duplicates, ${stats.skipped} skipped, ${stats.errors} errors.`;
  } catch (e) {
    summary = "";
    lines.push(`FAILED: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!summary) fail(back(key), `Import failed. ${lines.at(-1) ?? ""}`);
  refresh("/admin/deals");
  msg(key, summary);
}

export async function uploadFeed(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key") ?? "direct";
  const file = fd.get("file") as File | null;
  if (!file || !file.size) fail(back(key), "Choose a CSV or JSON file.");
  if (file.size > 5_000_000) fail(back(key), "Files must be under 5 MB.");
  let stats;
  try { stats = await importPromotions(key, parseFeed(await file.text()), () => {}, { sourceDetail: `Upload: ${file.name}` }); }
  catch (e) { fail(back(key), `Couldn’t read that file: ${e instanceof Error ? e.message : String(e)}`); }
  await logActivity(user, "integration.upload", `Imported ${file.name} via ${key}`, { entityType: "Integration", details: stats });
  refresh("/admin/deals");
  msg(key, `Uploaded ${file.name}: ${stats.created} new, ${stats.updated} updated, ${stats.proposed} proposed, ${stats.duplicates} duplicates, ${stats.skipped} skipped.`);
}

/** Pulls the network's advertiser list and links programs to retailers that already exist (matched by name). New stores are never created silently here. */
export async function syncAdvertisers(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  const integ = await db.integration.findUniqueOrThrow({ where: { key } });
  const c = getConnector(key);
  if (!c?.fetchAdvertisers || integ.status !== "CONNECTED") fail(back(key), "Connect and test this network first.");
  let linked = 0, updated = 0, unmatched = 0;
  try {
    const ads = await c.fetchAdvertisers(await connectorContext(key));
    for (const a of ads) {
      const existing = await db.affiliateProgram.findUnique({ where: { integrationId_advertiserId: { integrationId: integ.id, advertiserId: a.advertiserId } } });
      const data = { programStatus: a.programStatus, commissionStructure: a.commissionStructure ?? null, trackingUrlTemplate: a.trackingUrlTemplate ?? null, deepLinkEnabled: !!a.deepLinkEnabled, rawData: JSON.stringify(a.raw), importedAt: new Date() };
      if (existing) { await db.affiliateProgram.update({ where: { id: existing.id }, data }); updated++; continue; }
      const r = await db.retailer.findFirst({ where: { OR: [{ slug: slugify(a.name) }, { name: a.name }] } });
      if (!r) { unmatched++; continue; }
      await db.affiliateProgram.create({ data: { ...data, retailerId: r.id, integrationId: integ.id, advertiserId: a.advertiserId, source: "IMPORT" } });
      linked++;
    }
  } catch (e) { fail(back(key), `Sync failed: ${e instanceof Error ? e.message : String(e)}`); }
  await logActivity(user, "integration.advertisers", `${integ.name} advertiser sync: ${linked} linked, ${updated} updated, ${unmatched} unmatched`, { entityType: "Integration" });
  msg(key, `Advertisers synced: ${linked} linked to existing retailers, ${updated} updated, ${unmatched} without a matching retailer (add them under Retailers if you want them).`);
}

export async function mlTest() {
  const user = await requireStaff("integrations:manage");
  if (!mlConfigured()) fail(back(ML_KEY), "Add MAILERLITE_API_KEY to the server environment first.");
  const r = await testConnection();
  await logActivity(user, "integration.test", `MailerLite connection test ${r.ok ? "passed" : "failed"}`, { entityType: "Integration" });
  if (!r.ok) fail(back(ML_KEY), r.message);
  msg(ML_KEY, "Connected. MailerLite accepted the API token.");
}

export async function mlSetup() {
  const user = await requireStaff("integrations:manage");
  if (!(await mlIsConnected())) fail(back(ML_KEY), "Test the MailerLite connection first.");
  try { await ensureGroupsAndFields(NEWSLETTERS); }
  catch (e) { fail(back(ML_KEY), `Setup failed: ${e instanceof Error ? e.message : String(e)}`); }
  await logActivity(user, "integration.ml.setup", "Created or matched MailerLite groups and the Interests field");
  msg(ML_KEY, "Groups and the Interests field are ready.");
}

export async function mlSaveSender(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const row = await db.integration.findUniqueOrThrow({ where: { key: ML_KEY } });
  const s = parseJson<Record<string, unknown>>(row.settings, {});
  await db.integration.update({ where: { key: ML_KEY }, data: { settings: JSON.stringify({ ...s, fromName: str(fd, "fromName"), fromEmail: str(fd, "fromEmail"), replyTo: str(fd, "replyTo") }) } });
  await logActivity(user, "integration.ml.sender", "Updated newsletter sender details");
  msg(ML_KEY, "Sender details saved. The from address must be verified in MailerLite.");
}

export async function disconnect(fd: FormData) {
  const user = await requireStaff("integrations:manage");
  const key = str(fd, "key")!;
  if (str(fd, "confirm") !== "DISCONNECT") fail(back(key), "Type DISCONNECT to remove stored credentials.");
  await db.integration.update({ where: { key }, data: { encryptedCredentials: null, credentialHint: null, status: "NOT_CONFIGURED", isEnabled: false, lastTestOk: null } });
  await logActivity(user, "integration.disconnect", `Disconnected ${key} and deleted stored credentials`, { entityType: "Integration" });
  msg(key, "Disconnected. Stored credentials were deleted.");
}
