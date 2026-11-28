import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdminNav } from "./AdminNav";
import { adminLogout } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [pending, alerts, newsletters, feedback, submissions] = await Promise.all([
    db.deal.count({ where: { status: "PENDING_REVIEW" } }),
    db.alert.count({ where: { resolvedAt: null, severity: { in: ["WARNING", "CRITICAL"] } } }),
    db.newsletterCampaign.count({ where: { status: "PENDING_APPROVAL" } }),
    db.dealFeedback.count({ where: { status: "NEW", kind: { in: ["DID_NOT_WORK", "EXPIRED", "OTHER"] } } }),
    db.dealSubmission.count({ where: { status: "NEW" } }),
  ]);
  return (
    <div className="admin">
      <aside className="admin-side">
        <a href="/admin" className="logo"><img src="/brand/logo-horizontal-reversed.svg" alt="The Good Cart admin" /></a>
        <AdminNav counts={{ pending, alerts, newsletters, feedback: feedback + submissions }} role={user.role} />
        <div style={{ borderTop: "1px solid rgba(236,231,220,.14)", marginTop: 18, paddingTop: 14, fontSize: ".8rem" }}>
          <div style={{ padding: "0 10px 8px" }}>{user.email}<br /><span style={{ color: "#8E9A91" }}>{user.role}</span></div>
          <a href="/" target="_blank">View site ↗</a>
          <form action={adminLogout}><button className="link-btn" style={{ color: "#DCE2DA", padding: "8px 10px" }}>Sign out</button></form>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
