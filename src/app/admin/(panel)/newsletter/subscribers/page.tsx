import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, requireStaff } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { formatDate } from "@/lib/utils";
import { setSubscriberStatus } from "../actions";

export default async function Subscribers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const where: Prisma.SubscriberWhereInput = {};
  if (sp.status) where.status = sp.status;
  if (sp.q) where.email = { contains: sp.q.toLowerCase(), mode: "insensitive" };
  const [rows, total, bySource] = await Promise.all([
    db.subscriber.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
    db.subscriber.count({ where }),
    db.subscriber.groupBy({ by: ["source"], _count: true, orderBy: { _count: { source: "desc" } }, take: 10 }),
  ]);
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/newsletter" className="small">← Newsletter</Link><h1>Subscribers</h1><p className="sub">{total} matching. Unsubscribes in Constant Contact sync back here and are always honored.</p></div>{can(user.role, "newsletter:approve") && <a className="btn btn-outline btn-sm" href="/admin/export/subscribers">Export CSV</a>}</div>
      <p className="small mb-2">Top sources: {bySource.map((s) => `${s.source} (${s._count})`).join(" · ") || "none yet"}</p>
      <form className="row mb-2"><input name="q" className="input" defaultValue={sp.q} placeholder="Search email" style={{ maxWidth: 240 }} /><select name="status" className="select" defaultValue={sp.status ?? ""} style={{ width: "auto" }}><option value="">Any status</option><option>ACTIVE</option><option>UNSUBSCRIBED</option><option>SUPPRESSED</option></select><button className="btn btn-outline btn-sm">Filter</button></form>
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Email</th><th>Name</th><th>Interests</th><th>Source</th><th>Consent</th><th>Status</th><th>Sync</th><th></th></tr></thead>
        <tbody>{rows.map((s) => <tr key={s.id}><td>{s.email}</td><td>{s.firstName ?? ""}</td><td className="small">{parseJson<string[]>(s.interests, []).join(", ")}</td><td className="small">{s.source}</td><td className="small">{s.consent ? formatDate(s.consentAt ?? s.createdAt) : "No"}</td><td><span className={`status ${s.status}`}>{s.status}</span></td><td><span className={`status ${s.syncStatus}`} title={s.syncError ?? undefined}>{s.syncStatus}</span></td>
          <td>{s.status === "ACTIVE" && can(user.role, "newsletter:approve") && <form action={setSubscriberStatus}><input type="hidden" name="id" value={s.id} /><button className="link-btn small" name="status" value="UNSUBSCRIBED">Unsubscribe</button> <button className="link-btn small" name="status" value="SUPPRESSED">Suppress</button></form>}</td></tr>)}</tbody></table></div>
    </>
  );
}
