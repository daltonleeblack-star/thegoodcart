import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { Check, Flash, Text } from "../../_ui";
import { bool, fail, refresh, str } from "../../_lib";

async function saveOverride(fd: FormData) {
  "use server";
  const user = await requireStaff("content:write");
  const path = str(fd, "path");
  if (!path || !path.startsWith("/")) fail("/admin/seo", "Path must start with /, e.g. /retailers/wayfair");
  if (str(fd, "remove")) { await db.seoOverride.deleteMany({ where: { path } }); }
  else {
    const data = { title: str(fd, "title"), description: str(fd, "description"), canonical: str(fd, "canonical"), noindex: bool(fd, "noindex") };
    await db.seoOverride.upsert({ where: { path }, update: data, create: { path, ...data } });
  }
  await logActivity(user, "seo.override", `${str(fd, "remove") ? "Removed" : "Saved"} SEO override for ${path}`);
  refresh(path);
  redirect("/admin/seo?saved=1");
}

export default async function AdminSeo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const now = new Date();
  const [rows, thinRetailers, noDesc, demoIndexed, topSearches] = await Promise.all([
    db.seoOverride.findMany({ orderBy: { path: "asc" } }),
    db.retailer.count({ where: { isActive: true, description: null, deals: { none: { status: "PUBLISHED", OR: [{ endsAt: null }, { endsAt: { gt: now } }] } } } }),
    db.category.count({ where: { isActive: true, OR: [{ description: null }, { intro: null }] } }),
    db.deal.count({ where: { isDemo: true, status: "PUBLISHED" } }),
    db.searchQuery.groupBy({ by: ["query"], _count: true, orderBy: { _count: { query: "desc" } }, take: 12 }),
  ]);
  return (
    <>
      <div className="admin-top"><div><h1>SEO</h1><p className="sub">Sitemap, robots, canonicals and structured data are generated automatically. Use overrides for specific pages.</p></div><div className="row"><a className="btn btn-outline btn-sm" href="/sitemap.xml" target="_blank">sitemap.xml ↗</a><a className="btn btn-outline btn-sm" href="/robots.txt" target="_blank">robots.txt ↗</a></div></div>
      <Flash sp={await searchParams} />
      <div className="kpis">
        <div className="kpi"><div className="v">{thinRetailers}</div><div className="l">Retailer pages kept noindex (no deals, no description)</div></div>
        <div className="kpi"><div className="v">{noDesc}</div><div className="l">Categories missing intro or description</div></div>
        <div className="kpi"><div className="v">{demoIndexed}</div><div className="l">Demo deals (always noindex)</div></div>
      </div>
      <div className="split">
        <div className="card">
          <h2>Page overrides</h2>
          {rows.length === 0 && <p className="small muted mb-2">No overrides yet.</p>}
          {rows.map((o) => <form key={o.id} action={saveOverride} className="mb-2" style={{ borderBottom: "1px solid var(--line-soft)", paddingBottom: 12 }}>
            <input type="hidden" name="path" value={o.path} /><strong>{o.path}</strong>
            <div className="form-grid mt-1"><Text name="title" label="Title" value={o.title} /><Text name="description" label="Description" value={o.description} /><Text name="canonical" label="Canonical" value={o.canonical} /></div>
            <div className="row"><Check name="noindex" label="noindex" checked={o.noindex} /><button className="btn btn-outline btn-sm">Save</button><button className="link-btn small" name="remove" value="1">Remove</button></div></form>)}
          <h2 className="mt-2">Add override</h2>
          <form action={saveOverride}><div className="form-grid"><Text name="path" label="Page path" required placeholder="/retailers/wayfair" /><Text name="title" label="Title" /><Text name="description" label="Description" /><Text name="canonical" label="Canonical (optional)" /></div><div className="row"><Check name="noindex" label="noindex" /><button className="btn btn-primary btn-sm">Add</button></div></form>
        </div>
        <div className="card"><h2>What shoppers search for</h2><p className="small muted mb-1">Candidates for guides or curated landing pages.</p>{topSearches.length ? <ol className="small">{topSearches.map((s) => <li key={s.query}>{s.query} <span className="muted">({s._count})</span></li>)}</ol> : <p className="small muted">No searches recorded yet.</p>}</div>
      </div>
    </>
  );
}
