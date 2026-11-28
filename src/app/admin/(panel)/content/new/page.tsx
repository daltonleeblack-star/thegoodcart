import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai/draft";
import { ARTICLE_TYPES } from "@/lib/constants";
import { Area, Flash, Pick, Text } from "../../../_ui";
import { ArticleForm } from "../_ArticleForm";
import { createAiDraft } from "../actions";

export default async function NewArticle({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("content:write");
  const cats = await db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/content" className="small">← Guides</Link><h1>New article</h1></div></div>
      <Flash sp={await searchParams} />
      <div className="card mb-2">
        <h2>Start from an AI draft</h2>
        {aiConfigured() ? (
          <form action={createAiDraft}>
            <div className="form-grid"><Text name="topic" label="Topic" required placeholder="How to shop end-of-season patio furniture sales" /><Pick name="categoryId" label="Category (pulls its live offers)" empty="None" options={cats.map((c) => [c.id, c.name])} /><Pick name="type" label="Type" value="GUIDE" options={Object.entries(ARTICLE_TYPES)} /></div>
            <Area name="notes" label="Notes for the writer (optional)" rows={2} />
            <button className="btn btn-outline btn-sm">Generate draft for review</button>
            <p className="hint mt-1">Takes up to a minute. The model may only mention offers that are live on the site, and the draft is saved as “In review”.</p>
          </form>
        ) : <p className="small muted">Set <code>ANTHROPIC_API_KEY</code> in the server environment to enable AI drafts. Everything else works without it.</p>}
      </div>
      <h2 className="mb-1" style={{ fontSize: "1.1rem" }}>Or write it yourself</h2>
      <ArticleForm />
    </>
  );
}
