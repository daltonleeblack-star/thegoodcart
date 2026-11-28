import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { ARTICLE_TYPES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default async function AdminContent() {
  await requireStaff();
  const rows = await db.article.findMany({ orderBy: { updatedAt: "desc" }, include: { category: { select: { name: true } } } });
  return (
    <>
      <div className="admin-top"><div><h1>Guides & articles</h1><p className="sub">AI drafts always start in review and need a human sign-off to publish.</p></div><Link className="btn btn-primary btn-sm" href="/admin/content/new">New article</Link></div>
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Title</th><th>Type</th><th>Category</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>{rows.map((a) => <tr key={a.id}><td><Link href={`/admin/content/${a.id}`}>{a.title}</Link>{a.aiGenerated && <span className="flag soft" style={{ marginLeft: 6 }}>AI{a.reviewedAt ? " · reviewed" : ""}</span>}</td><td>{ARTICLE_TYPES[a.type] ?? a.type}</td><td>{a.category?.name ?? "—"}</td><td><span className={`status ${a.status}`}>{a.status.replace("_", " ")}</span></td><td>{formatDate(a.updatedAt)}</td></tr>)}</tbody></table></div>
    </>
  );
}
