import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { activeDealWhere, classificationOrder, dealCardInclude } from "@/lib/deals";
import { DEAL_CLASSIFICATIONS, type Classification } from "@/lib/constants";
import { DealGrid } from "./DealCard";

const PAGE = 24;
const SORTS: Record<string, { label: string; orderBy: Prisma.DealOrderByWithRelationInput[] }> = {
  best: { label: "Best value", orderBy: [{ isFeatured: "desc" }, { score: "desc" }] },
  newest: { label: "Newest", orderBy: [{ createdAt: "desc" }] },
  ending: { label: "Ending soonest", orderBy: [{ endsAt: "asc" }] },
  popular: { label: "Most popular", orderBy: [{ clickCount: "desc" }, { copyCount: "desc" }] },
  editors: { label: "Editor's picks", orderBy: [{ isEditorsPick: "desc" }, { score: "desc" }] },
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function DealListing({ basePath, searchParams, where = {}, classification, source, showFilters = true, emptyText }: {
  basePath: string; searchParams: SP; where?: Prisma.DealWhereInput; classification?: Classification; source: string; showFilters?: boolean; emptyText?: string;
}) {
  const sort = one(searchParams.sort) && SORTS[one(searchParams.sort)!] ? one(searchParams.sort)! : "best";
  const type = one(searchParams.type);
  const cat = one(searchParams.category);
  const page = Math.max(1, Number(one(searchParams.page)) || 1);

  const filters: Prisma.DealWhereInput[] = [activeDealWhere(), where];
  if (type === "codes") filters.push({ code: { not: null } });
  if (type === "sales") filters.push({ code: null });
  if (type === "free-shipping") filters.push({ OR: [{ freeShipping: true }, { offerType: "FREE_SHIPPING" }] });
  if (cat) filters.push({ OR: [{ category: { slug: cat } }, { category: { parent: { slug: cat } } }] });
  const fullWhere = { AND: filters };
  const orderBy = searchParams.sort ? SORTS[sort].orderBy : classificationOrder(classification);

  const [deals, total, cats] = await Promise.all([
    db.deal.findMany({ where: fullWhere, include: dealCardInclude, orderBy, take: PAGE, skip: (page - 1) * PAGE }),
    db.deal.count({ where: fullWhere }),
    showFilters ? db.category.findMany({ where: { isActive: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true, shortName: true } }) : Promise.resolve([]),
  ]);
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { sort: one(searchParams.sort), type, category: cat, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `${basePath}${s ? `?${s}` : ""}`;
  };
  const pages = Math.ceil(total / PAGE);

  return (
    <div>
      {showFilters && (
        <>
          <div className="filterbar" role="navigation" aria-label="Deal type">
            {[["", "All offers"], ["codes", "Promo codes"], ["sales", "Sales"], ["free-shipping", "Free shipping"]].map(([v, l]) => (
              <Link key={v} href={qs({ type: v || undefined, page: undefined })} className={`chip ${(type ?? "") === v ? "is-active" : ""}`}>{l}</Link>
            ))}
            <span style={{ width: 1, background: "var(--line)", margin: "0 4px" }} />
            {Object.entries(DEAL_CLASSIFICATIONS).filter(([k]) => k !== classification).slice(0, 6).map(([k, v]) => (
              <Link key={k} href={`/deals/${k}`} className="chip">{v.label}</Link>
            ))}
          </div>
          <div className="toolbar">
            <p className="small muted mb-0">{total} active offer{total === 1 ? "" : "s"}{cat ? ` in ${cats.find((c) => c.slug === cat)?.name ?? cat}` : ""}</p>
            <form method="get" action={basePath} className="row">
              {type && <input type="hidden" name="type" value={type} />}
              <label className="small muted" htmlFor="cat-filter">Category</label>
              <select id="cat-filter" name="category" className="select" defaultValue={cat ?? ""} style={{ width: "auto", minHeight: 38 }}>
                <option value="">All</option>
                {cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
              <label className="small muted" htmlFor="sort-filter">Sort</label>
              <select id="sort-filter" name="sort" className="select" defaultValue={sort} style={{ width: "auto", minHeight: 38 }}>
                {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
              <button className="btn btn-outline btn-sm" type="submit">Apply</button>
            </form>
          </div>
        </>
      )}
      <DealGrid deals={deals} source={source} empty={emptyText} />
      {pages > 1 && (
        <nav className="row mt-3" aria-label="Pagination" style={{ justifyContent: "center" }}>
          {page > 1 && <Link className="btn btn-outline btn-sm" href={qs({ page: String(page - 1) })} rel="prev">← Previous</Link>}
          <span className="small muted">Page {page} of {pages}</span>
          {page < pages && <Link className="btn btn-outline btn-sm" href={qs({ page: String(page + 1) })} rel="next">Next →</Link>}
        </nav>
      )}
    </div>
  );
}
