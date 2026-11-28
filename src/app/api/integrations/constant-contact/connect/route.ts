import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession, can } from "@/lib/auth";
import { buildAuthorizeUrl, ccConfigured } from "@/lib/email/constantContact";

export async function GET(req: Request) {
  const user = await getSession();
  if (!user || !can(user.role, "integrations:manage")) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (!ccConfigured()) return NextResponse.redirect(new URL("/admin/integrations?cc=missing-env", req.url));
  const { url, verifier, state } = buildAuthorizeUrl();
  const c = await cookies();
  c.set("cc_oauth", JSON.stringify({ verifier, state }), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/integrations/constant-contact", maxAge: 600 });
  return NextResponse.redirect(url);
}
