import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { PERMISSIONS, STAFF_ROLES, type Permission, type Role } from "./constants";
import { SESSION_COOKIE, signSession, verifySession } from "./session";

export async function getSession() {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  // Re-check the user on every request so role changes and deactivation take effect immediately.
  const user = await db.user.findUnique({ where: { id: s.sub }, select: { id: true, email: true, name: true, role: true, isActive: true } });
  if (!user || !user.isActive) return null;
  return user;
}

export function can(role: string | undefined, permission: Permission) {
  return !!role && (PERMISSIONS[permission] as readonly string[]).includes(role);
}

/** Use at the top of every admin page and server action. */
export async function requireStaff(permission: Permission = "admin:read") {
  const user = await getSession();
  if (!user || !STAFF_ROLES.includes(user.role as Role)) redirect("/admin/login");
  if (!can(user.role, permission)) throw new Error(`Your role (${user.role}) can't do that (${permission}).`);
  return user;
}

export async function login(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  // Always run a compare to keep timing roughly constant.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!user || !ok || !user.isActive) return null;
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await startSession(user);
  return user;
}

export async function startSession(user: { id: string; role: string; email: string; name: string | null }) {
  const token = await signSession({ sub: user.id, role: user.role, email: user.email, name: user.name });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 7,
  });
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
