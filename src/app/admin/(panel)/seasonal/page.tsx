import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Area, Check, Flash, Text } from "../../_ui";
import { saveSeasonal } from "../categories/actions";

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function AdminSeasonal({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const events = await db.seasonalEvent.findMany({ orderBy: { startsAt: "asc" } });
  const counts = Object.fromEntries((await db.deal.groupBy({ by: ["seasonalTag"], where: { status: "PUBLISHED" }, _count: true })).map((g) => [g.seasonalTag, g._count]));
  const Form = ({ e }: { e?: (typeof events)[number] }) => (
    <form action={saveSeasonal}>
      {e && <input type="hidden" name="id" value={e.id} />}
      <div className="form-grid"><Text name="name" label="Name" required value={e?.name} /><Text name="slug" label="Slug" value={e?.slug} /><Text name="startsAt" label="Starts" type="date" value={day(e?.startsAt ?? null)} /><Text name="endsAt" label="Ends" type="date" value={day(e?.endsAt ?? null)} /></div>
      <Area name="intro" label="Intro" value={e?.intro} rows={2} />
      <div className="form-grid"><Text name="bannerUrl" label="Banner image URL" value={e?.bannerUrl} hint="Wide 8:3 photo, e.g. /images/site/seasonal-holiday.webp" /><Text name="bannerAlt" label="Banner alt text" value={e?.bannerAlt} /></div>
      <div className="form-grid"><Text name="seoTitle" label="SEO title" value={e?.seoTitle} /><Text name="seoDescription" label="SEO description" value={e?.seoDescription} /></div>
      <div className="row"><Check name="isActive" label="Active" checked={e ? e.isActive : true} /><button className="btn btn-outline btn-sm">{e ? "Save" : "Add event"}</button></div>
    </form>
  );
  return (
    <>
      <div className="admin-top"><div><h1>Seasonal events</h1><p className="sub">Events power /seasonal pages and the homepage Seasonal section. Tag deals with an event from the deal editor.</p></div></div>
      <Flash sp={await searchParams} />
      {events.map((e) => <details key={e.id} className="card"><summary><strong>{e.name}</strong> <span className="muted small">· {day(e.startsAt)} → {day(e.endsAt)} · {counts[e.slug] ?? 0} published deals{e.isActive ? "" : " · inactive"}</span></summary><div className="mt-2"><Form e={e} /></div></details>)}
      <div className="card"><h2>New event</h2><Form /></div>
    </>
  );
}
