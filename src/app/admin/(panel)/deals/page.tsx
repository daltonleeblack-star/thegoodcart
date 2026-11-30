import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { DEAL_STATUSES } from "@/lib/constants";
import { savingsLabel } from "@/lib/deals";
import { FLAG_LABELS, type QualityFlag } from "@/lib/automation/quality";
import { parseJson } from "@/lib/json";
import { formatDate } from "@/lib/utils";
import { bulkDeals } from "./actions";

type SP = Record<string, string | undefined>;

export default async function AdminDeals({ searchParams }: { searchParams: Promise<SP> }) {
  await requireStaff();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.DealWhereInput = {};
  if (sp.status) where.status = sp.status;
  if (sp.source) where.source = sp.source;
  if (sp.flagged) where.NOT = { flags: "[]" };
  if (sp.verification) where.verificationStatus = sp.verification;
  if (sp.pending) where.pendingUpdate = { not: null };
  if (sp.q) where.OR = [{ title: { contains: sp.q, mode: "insensitive" } }, { code: { contains: sp.q, mode: "insensitive" } }, { retailer: { name: { contains: sp.q, mode: "insensitive" } } }];
  const [deals, total, counts] = await Promise.all([
    db.deal.findMany({ where, include: { retailer: { select: { name: true } }, category: { select: { name: true } }, integration: { select: { name: true } } }, orderBy: [{ updatedAt: "desc" }], take: 50, skip: (page - 1) * 50 }),
    db.deal.count({ where }),
    db.deal.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  const link = (patch: SP) => { const p = new URLSearchParams(Object.entries({ ...sp, page: undefined, ...patch }).filter(([, v]) => v) as unknown as [string, string][]); return `/admin/deals${p.size ? `?${p}` : ""}`; };

  return (
    <>
      <div className="admin-top"><div><h1>Deals</h1><p className="sub">{total} matching · imports land in the review queue unless their source is trusted.</p></div><Link className="btn btn-primary btn-sm" href="/admin/deals/new">Add deal</Link></div>
      {sp.deleted && <div className="notice ok">Deal deleted. The full record is kept in the activity log.</div>}
      <div className="tabs">
        <Link className={`chip ${!sp.status ? "is-active" : ""}`} href={link({ status: undefined })}>All</Link>
        {DEAL_STATUSES.map((s) => <Link key={s} className={`chip ${sp.status === s ? "is-active" : ""}`} href={link({ status: s })}>{s.replace("_", " ").toLowerCase()} {count[s] ? `(${count[s]})` : ""}</Link>)}
      </div>
      <form className="row mb-2" method="get">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <input name="q" className="input" placeholder="Search title, code or retailer" defaultValue={sp.q} style={{ maxWidth: 280 }} />
        <select name="source" className="select" defaultValue={sp.source ?? ""} style={{ width: "auto" }}><option value="">Any source</option><option>MANUAL</option><option>IMPORT</option><option>SUBMISSION</option><option>DEMO</option></select>
        <select name="verification" className="select" defaultValue={sp.verification ?? ""} style={{ width: "auto" }}><option value="">Any verification</option><option>UNVERIFIED</option><option>VERIFIED</option><option>FAILED</option></select>
        <label className="check"><input type="checkbox" name="flagged" value="1" defaultChecked={!!sp.flagged} /> Has flags</label>
        <label className="check"><input type="checkbox" name="pending" value="1" defaultChecked={!!sp.pending} /> Proposed updates</label>
        <button className="btn btn-outline btn-sm">Filter</button>
      </form>
      <form action={bulkDeals} className="card">
        <div className="row mb-2">
          <select name="bulk" className="select" style={{ width: "auto" }} defaultValue=""><option value="" disabled>Bulk action…</option><option value="publish">Approve & publish</option><option value="reject">Reject</option><option value="draft">Move to draft</option><option value="archive">Archive</option><option value="feature">Feature</option><option value="unfeature">Unfeature</option><option value="pick">Editor&apos;s pick</option><option value="unpick">Remove editor&apos;s pick</option></select>
          <button className="btn btn-outline btn-sm">Apply to selected</button>
        </div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th></th><th>Deal</th><th>Retailer</th><th>Status</th><th>Verification</th><th>Ends</th><th>Source</th><th>Clicks</th><th>Flags</th></tr></thead>
          <tbody>{deals.map((d) => {
            const flags = parseJson<QualityFlag[]>(d.flags, []);
            return (
              <tr key={d.id}>
                <td><input type="checkbox" name="ids" value={d.id} aria-label={`Select ${d.title}`} /></td>
                <td style={{ minWidth: 240 }}><Link href={`/admin/deals/${d.id}`}>{savingsLabel(d)} · {d.title}</Link>{d.code && <div className="xs"><span className="code-pill">{d.code}</span></div>}<div className="xs muted">{d.category?.name ?? "Uncategorized"}{d.isFeatured ? " · Featured" : ""}{d.isExclusive ? " · Exclusive" : ""}{d.isSponsored ? " · Sponsored" : ""}{d.isDemo ? " · Demo" : ""}</div></td>
                <td>{d.retailer.name}</td>
                <td><span className={`status ${d.status}`}>{d.status.replace("_", " ")}</span>{d.pendingUpdate && <div className="xs" style={{ color: "var(--brass-ink)" }}>Update proposed</div>}</td>
                <td><span className={`status ${d.verificationStatus}`}>{d.verificationStatus}</span></td>
                <td className="nowrap">{d.endsAt ? formatDate(d.endsAt, { month: "short", day: "numeric" }) : "—"}</td>
                <td className="xs">{d.integration?.name ?? d.source}</td>
                <td>{d.clickCount}</td>
                <td><div className="flags">{flags.map((f) => <span key={f} className={`flag ${["missing-expiry", "no-affiliate-link"].includes(f) ? "soft" : ""}`}>{FLAG_LABELS[f] ?? f}</span>)}</div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
        {!deals.length && <p className="muted small mt-2">No deals match.</p>}
      </form>
      <div className="row mt-2">{page > 1 && <Link className="btn btn-outline btn-sm" href={link({ page: String(page - 1) })}>← Prev</Link>}{page * 50 < total && <Link className="btn btn-outline btn-sm" href={link({ page: String(page + 1) })}>Next →</Link>}</div>
    </>
  );
}
