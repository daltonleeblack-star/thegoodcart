"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, login, logout, startSession } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { headers } from "next/headers";

export type AuthState = { error?: string };

export async function signIn(_: AuthState, fd: FormData): Promise<AuthState> {
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  if (!rateLimit(`login:${ip}`, 10, 15 * 60_000).ok) return { error: "Too many attempts. Try again in a few minutes." };
  const user = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  if (!user) return { error: "That email and password don't match." };
  redirect(user.role === "SHOPPER" ? "/saved" : "/admin");
}

const Reg = z.object({ email: z.string().email(), password: z.string().min(10, "Use at least 10 characters."), name: z.string().max(80).optional() });

export async function register(_: AuthState, fd: FormData): Promise<AuthState> {
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  if (!rateLimit(`register:${ip}`, 5, 60 * 60_000).ok) return { error: "Too many attempts. Try again later." };
  const parsed = Reg.safeParse({ email: fd.get("email"), password: fd.get("password"), name: fd.get("name") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const email = parsed.data.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) return { error: "An account with that email already exists. Try signing in." };
  const user = await db.user.create({ data: { email, name: parsed.data.name, passwordHash: await hashPassword(parsed.data.password), role: "SHOPPER" } });
  await startSession(user);
  redirect("/saved");
}

export async function signOut() {
  await logout();
  redirect("/");
}
