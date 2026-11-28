import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { savingsLabel } from "@/lib/deals";

const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 100) : []) as string[];

/** Resolves saved/recent ids into display data. Signed-in shoppers also get their account-synced items. */
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  let dealIds = ids(b.deals), retailerIds = ids(b.retailers);
  const user = await getSession();
  if (user) {
    const items = await db.savedItem.findMany({ where: { userId: user.id } });
    dealIds = [...new Set([...dealIds, ...items.filter((i) => i.kind === "DEAL").map((i) => i.refId)])];
    retailerIds = [...new Set([...retailerIds, ...items.filter((i) => i.kind === "RETAILER").map((i) => i.refId)])];
  }
  const recentIds = ids(b.recent);
  const now = new Date();
  const deals = await db.deal.findMany({ where: { id: { in: [...dealIds, ...recentIds] }, status: { in: ["PUBLISHED", "EXPIRED"] } }, include: { retailer: { select: { name: true, slug: true } } } });
  const map = (id: string) => {
    const d = deals.find((x) => x.id === id);
    if (!d) return null;
    const active = d.status === "PUBLISHED" && (!d.endsAt || d.endsAt > now) && (!d.startsAt || d.startsAt <= now);
    return { id: d.id, slug: d.slug, title: d.title, savings: savingsLabel(d), retailer: d.retailer.name, retailerSlug: d.retailer.slug, code: active ? d.code : null, active, endsAt: d.endsAt };
  };
  const stores = await db.retailer.findMany({ where: { id: { in: retailerIds }, isActive: true }, include: { _count: { select: { deals: { where: { status: "PUBLISHED", OR: [{ endsAt: null }, { endsAt: { gt: now } }] } } } } } });
  return NextResponse.json({
    saved: dealIds.map(map).filter(Boolean),
    recent: recentIds.map(map).filter(Boolean),
    stores: stores.map((s) => ({ id: s.id, slug: s.slug, name: s.name, deals: s._count.deals })),
  });
}
