import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { CONNECTORS } from "@/lib/affiliate/registry";
import { formatDate } from "@/lib/utils";

const LABEL: Record<string, string> = { NOT_CONFIGURED: "Not configured", CONFIGURED: "Saved, not tested", CONNECTED: "Connected", ERROR: "Error", DISABLED: "Disabled" };

export default async function AdminIntegrations({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("integrations:manage");
  const sp = await searchParams;
  const rows = await db.integration.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }], include: { _count: { select: { programs: true, deals: true } } } });
  return (
    <>
      <div className="admin-top"><div><h1>Integrations</h1><p className="sub">Nothing is marked connected until its credentials pass a live test.</p></div></div>
      <div className="grid grid-2">
        {rows.map((i) => {
          const c = CONNECTORS[i.key];
          return (
            <Link key={i.id} href={`/admin/integrations/${i.key}`} className="card" style={{ textDecoration: "none", color: "inherit" }}>
              <div className="row" style={{ justifyContent: "space-between" }}><h2 className="mb-0">{i.name}</h2><span className={`status ${i.status}`}>{LABEL[i.status] ?? i.status}</span></div>
              <p className="small muted mt-1">{c?.summary ?? (i.key === "mailerlite" ? "Email signups, newsletter groups, interests and campaign drafts via the MailerLite API." : "")}</p>
              <p className="small mt-1">{i.kind === "AFFILIATE" ? `${i._count.programs} programs · ${i._count.deals} deals · ${i.isEnabled ? "scheduled imports on" : "scheduled imports off"} · ${i.publishMode === "AUTO_PUBLISH" ? "auto-publish" : "manual review"}` : "Email"}</p>
              <p className="small muted">{i.lastTestedAt ? `Last tested ${formatDate(i.lastTestedAt)}` : "Never tested"}{i.lastImportAt ? ` · last import ${formatDate(i.lastImportAt)}` : ""}</p>
              {i.lastError && <p className="small" style={{ color: "var(--alert)" }}>{i.lastError.slice(0, 160)}</p>}
            </Link>
          );
        })}
      </div>
    </>
  );
}
