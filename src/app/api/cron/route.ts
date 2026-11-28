import { NextResponse, type NextRequest } from "next/server";
import { runDueJobs } from "@/lib/automation/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** For serverless hosts: call every 5–15 minutes with `Authorization: Bearer $CRON_SECRET` (Vercel Cron does this automatically). */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const results = await runDueJobs("CRON");
  return NextResponse.json({ ok: true, ran: Object.keys(results) });
}
