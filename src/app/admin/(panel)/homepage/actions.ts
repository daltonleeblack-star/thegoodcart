"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { setSetting } from "@/lib/settings";
import { bool, num, refresh, str } from "../../_lib";

export async function saveSections(fd: FormData) {
  const user = await requireStaff("homepage:write");
  const rows = await db.homepageSection.findMany();
  for (const s of rows) {
    const p = (k: string) => `${s.key}.${k}`;
    const pinned = (str(fd, p("pinned")) ?? "").split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
    // Accept deal slugs or ids; store ids.
    const found = pinned.length ? await db.deal.findMany({ where: { OR: [{ id: { in: pinned } }, { slug: { in: pinned } }] }, select: { id: true, slug: true } }) : [];
    const ids = pinned.map((x) => found.find((d) => d.id === x || d.slug === x)?.id).filter(Boolean);
    await db.homepageSection.update({
      where: { id: s.id },
      data: { title: str(fd, p("title")) ?? s.title, subtitle: str(fd, p("subtitle")), isEnabled: bool(fd, p("enabled")), sortOrder: num(fd, p("order")) ?? s.sortOrder, limit: Math.max(0, Math.min(24, num(fd, p("limit")) ?? s.limit)), pinnedIds: JSON.stringify(ids) },
    });
  }
  await setSetting("site.announcement", str(fd, "announcement") ?? "");
  await setSetting("site.heroImageUrl", str(fd, "heroImageUrl") ?? "");
  await setSetting("site.heroImageAlt", str(fd, "heroImageAlt") ?? "");
  await setSetting("sponsored.maxPerSection", String(Math.max(0, num(fd, "maxSponsored") ?? 1)));
  await logActivity(user, "homepage.update", "Updated homepage sections");
  refresh("/admin/homepage");
  redirect("/admin/homepage?saved=1");
}
