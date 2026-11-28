import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { parseJson } from "@/lib/json";
import { Flash, Text } from "../../_ui";
import { saveSections } from "./actions";

export default async function AdminHomepage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const [sections, settings] = await Promise.all([db.homepageSection.findMany({ orderBy: { sortOrder: "asc" } }), getSettings()]);
  const allPinned = sections.flatMap((s) => parseJson<string[]>(s.pinnedIds, []));
  const slugs = Object.fromEntries((await db.deal.findMany({ where: { id: { in: allPinned } }, select: { id: true, slug: true } })).map((d) => [d.id, d.slug]));
  return (
    <>
      <div className="admin-top"><div><h1>Homepage</h1><p className="sub">Turn sections on or off, reorder them, and pin deals. Everything else fills itself from live data.</p></div><a className="btn btn-outline btn-sm" href="/" target="_blank">Preview ↗</a></div>
      <Flash sp={await searchParams} />
      <form action={saveSections} className="stack">
        <div className="card">
          <h2>Hero & announcements</h2>
          <div className="form-grid">
            <Text name="heroImageUrl" label="Hero image URL" value={settings["site.heroImageUrl"]} hint="Leave blank to use the illustrated fallback. Use licensed lifestyle photography." />
            <Text name="heroImageAlt" label="Hero image alt text" value={settings["site.heroImageAlt"]} />
            <Text name="announcement" label="Announcement bar (optional)" value={settings["site.announcement"]} />
            <Text name="maxSponsored" label="Max sponsored deals per section" type="number" value={settings["sponsored.maxPerSection"]} hint="Sponsored placements are always labeled." />
          </div>
        </div>
        <div className="card tbl-wrap">
          <table className="tbl">
            <thead><tr><th>On</th><th>Order</th><th>Section</th><th>Title & subtitle</th><th>Items</th><th>Pinned deals (slugs)</th></tr></thead>
            <tbody>{sections.map((s) => (
              <tr key={s.id}>
                <td><input type="checkbox" name={`${s.key}.enabled`} defaultChecked={s.isEnabled} aria-label={`Show ${s.title}`} /></td>
                <td><input className="input" name={`${s.key}.order`} type="number" defaultValue={s.sortOrder} style={{ width: 70 }} aria-label="Order" /></td>
                <td className="small muted">{s.key.replace(/_/g, " ").toLowerCase()}</td>
                <td style={{ minWidth: 260 }}><input className="input mb-1" name={`${s.key}.title`} defaultValue={s.title} aria-label="Title" /><input className="input" name={`${s.key}.subtitle`} defaultValue={s.subtitle ?? ""} placeholder="Subtitle" aria-label="Subtitle" /></td>
                <td><input className="input" name={`${s.key}.limit`} type="number" defaultValue={s.limit} style={{ width: 70 }} aria-label="Items" /></td>
                <td style={{ minWidth: 220 }}><textarea className="textarea" rows={2} name={`${s.key}.pinned`} defaultValue={parseJson<string[]>(s.pinnedIds, []).map((id) => slugs[id] ?? id).join("\n")} aria-label="Pinned deals" /></td>
              </tr>))}</tbody>
          </table>
          <p className="hint mt-1">Pinned deals show first while they’re active. Expired pins drop off automatically.</p>
        </div>
        <div className="form-actions"><button className="btn btn-primary">Save homepage</button></div>
      </form>
    </>
  );
}
