import { db } from "@/lib/db";
import { decryptJson, encryptJson, mask } from "@/lib/crypto";
import { parseJson } from "@/lib/json";
import { amazon } from "./connectors/amazon";
import { awin } from "./connectors/awin";
import { cj } from "./connectors/cj";
import { direct } from "./connectors/direct";
import { impact } from "./connectors/impact";
import { rakuten } from "./connectors/rakuten";
import { shareasale } from "./connectors/shareasale";
import type { Connector, ConnectorContext } from "./types";

/** Add a network: write a connector, register it here, and it appears in Admin → Integrations. */
export const CONNECTORS: Record<string, Connector> = { impact, cj, awin, rakuten, shareasale, amazon, direct };
export const getConnector = (key: string) => CONNECTORS[key] ?? null;

export async function connectorContext(integrationKey: string, log: (l: string) => void = () => {}): Promise<ConnectorContext> {
  const integ = await db.integration.findUniqueOrThrow({ where: { key: integrationKey } });
  return {
    credentials: decryptJson<Record<string, string>>(integ.encryptedCredentials) ?? {},
    settings: parseJson<Record<string, string>>(integ.settings, {}),
    log,
  };
}

/** Saves credentials encrypted. Blank secret fields keep the existing value so admins never need to re-enter them. */
export async function saveCredentials(integrationKey: string, input: Record<string, string>) {
  const connector = getConnector(integrationKey);
  const integ = await db.integration.findUniqueOrThrow({ where: { key: integrationKey } });
  const current = decryptJson<Record<string, string>>(integ.encryptedCredentials) ?? {};
  const next: Record<string, string> = { ...current };
  for (const f of connector?.credentialFields ?? []) {
    const v = (input[f.name] ?? "").trim();
    if (v) next[f.name] = v;
  }
  const hint = (connector?.credentialFields ?? []).filter((f) => next[f.name]).map((f) => `${f.label}: ${f.secret ? mask(next[f.name]) : next[f.name]}`).join(" · ");
  const hasRequired = (connector?.credentialFields ?? []).filter((f) => f.required).every((f) => next[f.name]);
  await db.integration.update({
    where: { key: integrationKey },
    data: {
      encryptedCredentials: Object.keys(next).length ? encryptJson(next) : null,
      credentialHint: hint || null,
      // Saved is not the same as working: status only becomes CONNECTED after a successful test.
      status: hasRequired ? "CONFIGURED" : "NOT_CONFIGURED",
      lastTestOk: null,
    },
  });
}

export async function testIntegration(integrationKey: string) {
  const connector = getConnector(integrationKey);
  if (!connector) throw new Error("Unknown connector");
  let result: { ok: boolean; message: string };
  try {
    result = await connector.testConnection(await connectorContext(integrationKey));
  } catch (e) {
    result = { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
  await db.integration.update({
    where: { key: integrationKey },
    data: { lastTestedAt: new Date(), lastTestOk: result.ok, lastError: result.ok ? null : result.message, status: result.ok ? "CONNECTED" : "ERROR" },
  });
  return result;
}
