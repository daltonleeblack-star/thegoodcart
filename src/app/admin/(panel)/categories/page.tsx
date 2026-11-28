import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { activeDealWhere } from "@/lib/deals";
import { Flash } from "../../_ui";
import { CategoryForm } from "./_CategoryForm";

export default async function AdminCategories({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const cats = await db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { deals: { where: activeDealWhere() } } } } }, _count: { select: { deals: { where: activeDealWhere() } } } } });
  return (
    <>
      <div className="admin-top"><div><h1>Categories</h1><p className="sub">Keywords drive auto-categorization. Editors can always override a deal’s category.</p></div></div>
      <Flash sp={await searchParams} />
      <div className="split">
        <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Category</th><th>Active deals</th><th>Interest</th><th>Status</th></tr></thead>
          <tbody>{cats.flatMap((c) => [
            <tr key={c.id}><td><Link href={`/admin/categories/${c.id}`}>{c.name}</Link></td><td>{c._count.deals}</td><td>{c.interestTag ?? "—"}</td><td>{c.isActive ? "Active" : "Hidden"}{c.isFeatured ? " · featured" : ""}</td></tr>,
            ...c.children.map((s) => <tr key={s.id}><td style={{ paddingLeft: 28 }}>↳ <Link href={`/admin/categories/${s.id}`}>{s.name}</Link></td><td>{s._count.deals}</td><td>{s.interestTag ?? "—"}</td><td>{s.isActive ? "Active" : "Hidden"}</td></tr>),
          ])}</tbody></table></div>
        <div><h2 className="mb-1" style={{ fontSize: "1.1rem" }}>Add category</h2><CategoryForm /></div>
      </div>
    </>
  );
}
