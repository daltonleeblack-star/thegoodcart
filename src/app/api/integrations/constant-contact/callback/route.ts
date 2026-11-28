import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getSession, can } from "@/lib/auth";
import { exchangeCode } from "@/lib/email/constantContact";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/log";

export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user || !can(user.role, "integrations:manage")) return NextResponse.redirect(new URL("/admin/login", req.url));
  const c = await cookies();
  const saved = JSON.parse(c.get("cc_oauth")?.value ?? "{}");
  c.delete("cc_oauth");
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== saved.state) return NextResponse.redirect(new URL("/admin/integrations?cc=state-mismatch", req.url));
  try {
    const account = await exchangeCode(code, saved.verifier);
    await logActivity(user, "integration.connect", `Connected Constant Contact (${account.organization_name ?? "account"})`, { entityType: "Integration" });
    return NextResponse.redirect(new URL("/admin/integrations?cc=connected", req.url));
  } catch (e) {
    await db.integration.update({ where: { key: "constant_contact" }, data: { status: "ERROR", lastError: e instanceof Error ? e.message : String(e) } });
    return NextResponse.redirect(new URL("/admin/integrations?cc=error", req.url));
  }
}
