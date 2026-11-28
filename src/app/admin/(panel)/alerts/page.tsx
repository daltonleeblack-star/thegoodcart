import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { formatDate } from "@/lib/utils";
import { refresh, str } from "../../_lib";

async function resolveAlert(fd: FormData) {
  "use server";
  const user = await requireStaff("deals:write");
  const id = str(fd, "id");
  const where = id ? { id } : { resolvedAt: null, severity: "INFO" };
  const r = await db.alert.updateMany({ where, data: { resolvedAt: new Date(), resolvedBy: user.email } });
  await logActivity(user, "alert.resolve", `Resolved ${r.count} alert(s)`);
  refresh("/admin/alerts");
}

const LINKS: Record<string, string> = { Deal: "/admin/deals/", Retailer: "/admin/retailers/", NewsletterCampaign: "/admin/newsletter/", Integration: "/admin/integrations/", AutomationJob: "/admin/automation" };

export default async function AdminAlerts({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const alerts = await db.alert.findMany({ where: sp.resolved ? { resolvedAt: { not: null } } : { resolvedAt: null }, orderBy: [{ createdAt: "desc" }], take: 200 });
  const order = { CRITICAL: 0, WARNING: 1, INFO: 2 } as Record<string, number>;
  alerts.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));
  return (
    <>
      <div className="admin-top"><div><h1>Alerts</h1><p className="sub">Broken links, failed jobs, import problems and items waiting on you.</p></div>
        <div className="row"><Link className="chip" href={sp.resolved ? "/admin/alerts" : "/admin/alerts?resolved=1"}>{sp.resolved ? "Show open" : "Show resolved"}</Link>{!sp.resolved && <form action={resolveAlert}><button className="btn btn-outline btn-sm">Resolve all info alerts</button></form>}</div></div>
      <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Severity</th><th>Alert</th><th>Type</th><th>Raised</th><th></th></tr></thead>
        <tbody>{alerts.length === 0 ? <tr><td colSpan={5} className="muted">All clear.</td></tr> : alerts.map((a) => (
          <tr key={a.id}><td><span className={`status ${a.severity}`}>{a.severity}</span></td><td>{a.message}{a.entityType && LINKS[a.entityType] && <> · <Link href={`${LINKS[a.entityType]}${a.entityType === "AutomationJob" ? "" : a.entityId}`}>Open</Link></>}</td><td className="small">{a.type.replace(/_/g, " ").toLowerCase()}</td><td className="small">{formatDate(a.createdAt)}</td>
            <td>{a.resolvedAt ? <span className="small muted">by {a.resolvedBy}</span> : <form action={resolveAlert}><input type="hidden" name="id" value={a.id} /><button className="link-btn small">Resolve</button></form>}</td></tr>))}</tbody></table></div>
    </>
  );
}
