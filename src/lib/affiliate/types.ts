/**
 * The contract every affiliate network connector implements.
 * Connectors only translate network data into these normalized shapes. They never write to the
 * database; the import pipeline (src/lib/automation) owns dedupe, categorization and publishing rules.
 */

export type CredentialField = { name: string; label: string; secret?: boolean; required?: boolean; help?: string };
export type SettingField = { name: string; label: string; help?: string; placeholder?: string };

export type NormalizedPromotion = {
  externalId: string;
  advertiserId: string;
  advertiserName: string;
  advertiserUrl?: string | null;
  title: string;
  description?: string | null;
  code?: string | null;
  offerTypeHint?: string | null; // network's own promotion type, mapped later
  discountPercent?: number | null;
  discountAmount?: number | null;
  freeShipping?: boolean;
  isExclusive?: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
  terms?: string | null;
  trackingUrl?: string | null; // used verbatim — never rewritten
  landingUrl?: string | null;
  categoryHint?: string | null;
  currency?: string;
  raw: unknown; // original record, stored for troubleshooting
};

export type NormalizedAdvertiser = {
  advertiserId: string;
  name: string;
  websiteUrl?: string | null;
  programStatus: "PENDING" | "ACTIVE" | "PAUSED" | "DECLINED" | "ENDED";
  commissionStructure?: string | null;
  trackingUrlTemplate?: string | null;
  deepLinkEnabled?: boolean;
  categoryHint?: string | null;
  currency?: string;
  raw: unknown;
};

export type NormalizedCommission = {
  externalId: string;
  advertiserId?: string | null;
  orderDate: Date;
  saleAmountCents?: number | null;
  commissionCents: number;
  currency: string;
  status: "PENDING" | "APPROVED" | "PAID" | "REVERSED";
  clickRef?: string | null; // our click id passed as sub id, when the network returns it
  raw: unknown;
};

export type ConnectorContext = {
  credentials: Record<string, string>;
  settings: Record<string, string>;
  log: (line: string) => void;
};

export type Connector = {
  key: string;
  name: string;
  website: string;
  docsUrl: string;
  summary: string;
  credentialFields: CredentialField[];
  settingFields?: SettingField[];
  capabilities: { promotions: boolean; advertisers: boolean; commissions: boolean; deepLinks: boolean };
  setupNotes: string[];
  testConnection(ctx: ConnectorContext): Promise<{ ok: boolean; message: string }>;
  fetchPromotions?(ctx: ConnectorContext): Promise<NormalizedPromotion[]>;
  fetchAdvertisers?(ctx: ConnectorContext): Promise<NormalizedAdvertiser[]>;
  fetchCommissions?(ctx: ConnectorContext, since: Date): Promise<NormalizedCommission[]>;
};

export function requireCreds(ctx: ConnectorContext, names: string[]) {
  const missing = names.filter((n) => !ctx.credentials[n]);
  if (missing.length) throw new Error(`Missing credentials: ${missing.join(", ")}`);
}

export const toCents = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v * 100));
