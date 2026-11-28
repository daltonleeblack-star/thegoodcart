// Edge-safe session token helpers (used by middleware and server code).
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "gc_session";
export type SessionPayload = { sub: string; role: string; email: string; name?: string | null };

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ characters).");
  return new TextEncoder().encode(s);
};

export async function signSession(p: SessionPayload, maxAgeSec = 60 * 60 * 24 * 7) {
  return new SignJWT({ role: p.role, email: p.email, name: p.name ?? null })
    .setProtectedHeader({ alg: "HS256" }).setSubject(p.sub).setIssuedAt()
    .setExpirationTime(`${maxAgeSec}s`).sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { sub: String(payload.sub), role: String(payload.role), email: String(payload.email), name: (payload.name as string) ?? null };
  } catch { return null; }
}
