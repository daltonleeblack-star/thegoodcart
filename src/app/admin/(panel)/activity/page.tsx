import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";

export default async function AdminActivity({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.ActivityLogWhereInput = {};
  if (sp.actor === "system") where.actorType = "SYSTEM"; else if (sp.actor === "user") where.actorType = "USER";
  if (sp.q) where.OR = [{ summary: { contains: sp.q, mode: "insensitive" } }, { action: { contains: sp.q, mode: "insensitive" } }];
  const rows = await db.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, skip: (page - 1) * 100, include: { actor: { select: { email: true } } } });
  const qs = (p: number) => `/admin/activity?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.actor ? { actor: sp.actor } : {}), page: String(p) })}`;
  return (
    <>
      <div className="admin-top"><div><h1>Activity log</h1><p className="sub">Every edit, import, job run and deletion, with before-states for destructive changes.</p></div></div>
      <form className="row mb-2"><input name="q" className="input" defaultValue={sp.q} placeholder="Search" style={{ maxWidth: 260 }} /><select name="actor" className="select" defaultValue={sp.actor ?? ""} style={{ width: "auto" }}><option value="">Everyone</option><option value="user">People</option><option value="system">Automation</option></select><button className="btn btn-outline btn-sm">Filter</button></form>
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Action</th><th>Details</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="small" style={{ whiteSpace: "nowrap" }}>{r.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</td><td className="small">{r.actor?.email ?? (r.actorType === "SYSTEM" ? "Automation" : r.actorType)}</td><td>{r.summary}</td><td className="small muted">{r.action}</td>
          <td>{r.details ? <details><summary className="small">View</summary><pre className="log" style={{ maxWidth: 420 }}>{r.details.slice(0, 3000)}</pre></details> : null}</td></tr>)}</tbody></table></div>
      <div className="row mt-2">{page > 1 && <Link className="chip" href={qs(page - 1)}>← Newer</Link>}{rows.length === 100 && <Link className="chip" href={qs(page + 1)}>Older →</Link>}</div>
    </>
  );
}
