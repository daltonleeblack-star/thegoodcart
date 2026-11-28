import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { Flash } from "../../../_ui";
import { ArticleForm } from "../_ArticleForm";
import { deleteArticle } from "../actions";

export default async function EditArticle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const a = await db.article.findUnique({ where: { id: (await params).id }, include: { retailers: true } });
  if (!a) notFound();
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/content" className="small">← Guides</Link><h1>{a.title}</h1><p className="sub"><span className={`status ${a.status}`}>{a.status.replace("_", " ")}</span>{a.aiGenerated ? " · AI-assisted" : ""}</p></div>{a.status === "PUBLISHED" && <a className="btn btn-outline btn-sm" href={`/guides/${a.slug}`} target="_blank">View ↗</a>}</div>
      <Flash sp={await searchParams} />
      <ArticleForm a={a} retailerIds={a.retailers.map((r) => r.retailerId)} />
      <div className="card mt-2"><h2>Delete</h2><form action={deleteArticle} className="row"><input type="hidden" name="id" value={a.id} /><input name="confirm" className="input" placeholder="Type DELETE" style={{ maxWidth: 150 }} /><button className="btn btn-danger btn-sm">Delete article</button></form></div>
    </>
  );
}
