import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Flash } from "../../../_ui";
import { CategoryForm } from "../_CategoryForm";

export default async function EditCategory({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const c = await db.category.findUnique({ where: { id: (await params).id }, include: { parent: true } });
  if (!c) notFound();
  const href = c.parent ? `/categories/${c.parent.slug}/${c.slug}` : `/categories/${c.slug}`;
  return (<><div className="admin-top"><div><Link href="/admin/categories" className="small">← Categories</Link><h1>{c.name}</h1></div><a className="btn btn-outline btn-sm" href={href} target="_blank">View page ↗</a></div><Flash sp={await searchParams} /><CategoryForm c={c} /></>);
}
