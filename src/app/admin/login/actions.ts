"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { login, logout } from "@/lib/auth";
import { STAFF_ROLES, type Role } from "@/lib/constants";
import { rateLimit } from "@/lib/ratelimit";
import { logActivity } from "@/lib/log";

export async function adminLogin(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  if (!rateLimit(`admin-login:${ip}`, 8, 15 * 60_000).ok) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const user = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (!user) return { error: "Incorrect email or password." };
  if (!STAFF_ROLES.includes(user.role as Role)) { await logout(); return { error: "This account doesn't have admin access." }; }
  await logActivity(user, "auth.login", `${user.email} signed in`);
  redirect("/admin");
}

export async function adminLogout() {
  await logout();
  redirect("/admin/login");
}
