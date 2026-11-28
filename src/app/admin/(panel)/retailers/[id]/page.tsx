import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { activeDealWhere } from "@/lib/deals";
import { formatDate } from "@/lib/utils";
import { Check, Flash, Pick, Text } from "../../../_ui";
import { RetailerForm } from "../_RetailerForm";
import { removeProgram, saveProgram } from "../actions";

const PROGRAM_STATUSES: [string, string][] = ["PENDING", "ACTIVE", "PAUSED", "DECLINED", "ENDED"].map((s) => [s, s.toLowerCase()]);

export default async function EditRetailer({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const r = await db.retailer.findUnique({ where: { id }, include: { categories: true, programs: { include: { integration: true, _count: { select: { deals: true } } } } } });
  if (!r) notFound();
  const [integrations, deals] = await Promise.all([
    db.integration.findMany({ where: { kind: "AFFILIATE" }, orderBy: { name: "asc" } }),
    db.deal.findMany({ where: { AND: [{ retailerId: id }, activeDealWhere()] }, orderBy: { score: "desc" }, take: 20, select: { id: true, title: true, endsAt: true, code: true } }),
  ]);
  const integOpts = integrations.map((i) => [i.id, `${i.name}${i.status === "CONNECTED" ? "" : ` (${i.status.replace("_", " ").toLowerCase()})`}`] as [string, string]);
  const ProgramFields = ({ p }: { p?: (typeof r.programs)[number] }) => (
    <>
      <div className="form-grid">
        <Pick name="integrationId" label="Network" required value={p?.integrationId} empty="Choose…" options={integOpts} />
        <Text name="advertiserId" label="Advertiser / merchant ID" value={p?.advertiserId} />
        <Pick name="programStatus" label="Program status" value={p?.programStatus ?? "PENDING"} options={PROGRAM_STATUSES} />
        <Text name="networkAccountId" label="Your publisher account ID (optional)" value={p?.networkAccountId} />
        <Text name="commissionStructure" label="Commission (for your records)" value={p?.commissionStructure} placeholder="4% sales, 30-day cookie" />
        <Text name="commissionRateBps" label="Rate in basis points" type="number" value={p?.commissionRateBps} hint="Informational only. Never used for ranking." />
      </div>
      <Text name="trackingUrlTemplate" label="Tracking link template" value={p?.trackingUrlTemplate} hint="Paste the network’s deep link format. {url} = landing page, {subid}/{clickid} = our click ID for commission matching." />
      <div className="checks"><Check name="deepLinkEnabled" label="Network allows deep links" checked={p?.deepLinkEnabled} /><Check name="isPrimary" label="Primary program for this store" checked={p?.isPrimary} /></div>
    </>
  );
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/retailers" className="small">← Retailers</Link><h1>{r.name}</h1><p className="sub">{r.isActive ? "Visible" : "Hidden"} · {r.isDemo ? "demo data · " : ""}added {formatDate(r.createdAt)}</p></div>
        <div className="row"><a className="btn btn-outline btn-sm" href={`/retailers/${r.slug}`} target="_blank">View page ↗</a><Link className="btn btn-outline btn-sm" href={`/admin/deals/new?retailer=${r.id}`}>Add deal</Link></div></div>
      <Flash sp={sp} />
      <div className="split">
        <RetailerForm r={r} />
        <aside className="stack">
          <div className="card" id="programs">
            <h2>Affiliate programs</h2>
            {r.programs.length === 0 && <p className="small muted mb-2">No programs yet. Clicks go to the plain website and are recorded as untracked.</p>}
            {r.programs.map((p) => (
              <details key={p.id} className="mb-2"><summary><strong>{p.integration.name}</strong> <span className={`status ${p.programStatus}`}>{p.programStatus}</span>{p.isPrimary && " · primary"} · {p._count.deals} deals</summary>
                <form action={saveProgram} className="mt-2"><input type="hidden" name="retailerId" value={r.id} /><input type="hidden" name="programId" value={p.id} /><ProgramFields p={p} /><button className="btn btn-outline btn-sm">Save program</button></form>
                <form action={removeProgram}><input type="hidden" name="programId" value={p.id} /><button className="link-btn small">Remove program</button></form>
              </details>
            ))}
            <details><summary className="btn btn-outline btn-sm">Add program</summary>
              <form action={saveProgram} className="mt-2"><input type="hidden" name="retailerId" value={r.id} /><ProgramFields /><button className="btn btn-primary btn-sm">Add program</button></form></details>
          </div>
          <div className="card"><h2>Active deals</h2>{deals.length ? <ul className="small" style={{ listStyle: "none", padding: 0, display: "grid", gap: 6 }}>{deals.map((d) => <li key={d.id}><Link href={`/admin/deals/${d.id}`}>{d.title}</Link>{d.endsAt ? <span className="muted"> · ends {formatDate(d.endsAt)}</span> : null}</li>)}</ul> : <p className="small muted">None live right now.</p>}</div>
        </aside>
      </div>
    </>
  );
}
