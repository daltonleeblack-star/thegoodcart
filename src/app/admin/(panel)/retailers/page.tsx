import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { activeDealWhere } from "@/lib/deals";

export default async function AdminRetailers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const where: Prisma.RetailerWhereInput = {};
  if (sp.q) where.name = { contains: sp.q, mode: "insensitive" };
  if (sp.hidden) where.isActive = false;
  if (sp.noprogram) where.programs = { none: {} };
  const now = new Date();
  const rows = await db.retailer.findMany({ where, orderBy: { name: "asc" }, include: { programs: { include: { integration: { select: { name: true } } } }, categories: { where: { isPrimary: true }, include: { category: { select: { name: true } } } }, _count: { select: { deals: { where: activeDealWhere(now) } } } } });
  return (
    <>
      <div className="admin-top"><div><h1>Retailers</h1><p className="sub">{rows.length} stores. Each can carry several affiliate programs.</p></div><Link className="btn btn-primary btn-sm" href="/admin/retailers/new">Add retailer</Link></div>
      <form className="row mb-2"><input name="q" className="input" placeholder="Search" defaultValue={sp.q} style={{ maxWidth: 260 }} />
        <label className="check"><input type="checkbox" name="hidden" value="1" defaultChecked={!!sp.hidden} /> Hidden only</label>
        <label className="check"><input type="checkbox" name="noprogram" value="1" defaultChecked={!!sp.noprogram} /> No affiliate program</label>
        <button className="btn btn-outline btn-sm">Filter</button></form>
      <div className="card tbl-wrap"><table className="tbl">
        <thead><tr><th>Retailer</th><th>Primary category</th><th>Programs</th><th>Active deals</th><th>Popularity</th><th>Status</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td><Link href={`/admin/retailers/${r.id}`}>{r.name}</Link>{r.isDemo && <span className="flag soft" style={{ marginLeft: 6 }}>demo</span>}{r.isFeatured && <span className="flag soft" style={{ marginLeft: 6 }}>featured</span>}</td>
            <td>{r.categories[0]?.category.name ?? "—"}</td>
            <td>{r.programs.length ? r.programs.map((p) => <div key={p.id}>{p.integration.name} <span className={`status ${p.programStatus}`}>{p.programStatus}</span></div>) : <span className="muted">None</span>}</td>
            <td>{r._count.deals}</td><td>{r.popularity}</td>
            <td><span className={`status ${r.isActive ? "ACTIVE" : "PENDING"}`}>{r.isActive ? "Visible" : "Hidden"}</span></td>
          </tr>))}</tbody></table></div>
    </>
  );
}
