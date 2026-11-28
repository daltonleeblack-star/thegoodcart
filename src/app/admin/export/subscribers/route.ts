import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { can, getSession } from "@/lib/auth";
import { logActivity } from "@/lib/log";

const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };

export async function GET() {
  const user = await getSession();
  if (!user || !can(user.role, "newsletter:approve")) return new NextResponse("Forbidden", { status: 403 });
  const rows = await db.subscriber.findMany({ orderBy: { createdAt: "asc" } });
  const head = ["email", "first_name", "status", "source", "consent", "consent_at", "interests", "tags", "created_at", "unsubscribed_at"];
  const csv = [head.join(","), ...rows.map((s) => [s.email, s.firstName, s.status, s.source, s.consent, s.consentAt?.toISOString(), s.interests, s.tags, s.createdAt.toISOString(), s.unsubscribedAt?.toISOString()].map(cell).join(","))].join("\n");
  await logActivity(user, "subscriber.export", `Exported ${rows.length} subscribers`);
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
