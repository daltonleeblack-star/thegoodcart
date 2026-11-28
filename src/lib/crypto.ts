import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** AES-256-GCM encryption for integration credentials. Server-only. */
function key(): Buffer {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) throw new Error("APP_ENCRYPTION_KEY is not set. Credentials cannot be stored.");
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes, base64 encoded.");
  return buf;
}

export function encryptJson(data: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

export function decryptJson<T = Record<string, string>>(payload: string | null | undefined): T | null {
  if (!payload) return null;
  const [v, iv, tag, enc] = payload.split(".");
  if (v !== "v1") throw new Error("Unknown credential format");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const dec = Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]);
  return JSON.parse(dec.toString("utf8")) as T;
}

export function mask(value: string | undefined | null): string {
  if (!value) return "";
  return value.length <= 4 ? "••••" : `•••• ${value.slice(-4)}`;
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
/** Hash identifiers (IP, UA) with the auth secret so raw values are never stored. */
export const privacyHash = (s: string) => sha256(`${process.env.AUTH_SECRET ?? ""}:${s}`).slice(0, 32);
