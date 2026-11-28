import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, hashPassword, requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { getSettings, setSetting } from "@/lib/settings";
import { bool, fail, refresh, str } from "../../_lib";

async function saveSending(fd: FormData) {
  "use server";
  const user = await requireStaff("users:manage"); // owner only: this authorizes real sends
  const allow = bool(fd, "allowScheduling");
  await setSetting("newsletter.allowScheduling", allow ? "true" : "false");
  await logActivity(user, "settings.sending", `${allow ? "Allowed" : "Turned off"} newsletter scheduling from the admin`);
  redirect("/admin/settings?saved=1");
}

async function purgeDemo(fd: FormData) {
  "use server";
  const user = await requireStaff("settings:manage");
  if (str(fd, "confirm") !== "REMOVE DEMO DATA") fail("/admin/settings", "Type REMOVE DEMO DATA to confirm.");
  const deals = await db.deal.deleteMany({ where: { isDemo: true } });
  const articles = await db.article.deleteMany({ where: { isDemo: true } });
  // Demo retailers that you've since given real programs or non-demo deals are kept.
  const retailers = await db.retailer.deleteMany({ where: { isDemo: true, programs: { none: {} }, deals: { none: {} } } });
  await logActivity(user, "demo.purge", `Removed demo data: ${deals.count} deals, ${retailers.count} retailers, ${articles.count} articles`);
  refresh("/");
  redirect(`/admin/settings?purged=${deals.count}`);
}

async function changePassword(fd: FormData) {
  "use server";
  const session = await requireStaff();
  const user = await db.user.findUniqueOrThrow({ where: { id: session.id } });
  const next = str(fd, "next") ?? "";
  if (!(await bcrypt.compare(str(fd, "current") ?? "", user.passwordHash))) fail("/admin/settings", "Current password is incorrect.");
  if (next.length < 12) fail("/admin/settings", "Use at least 12 characters.");
  if (next !== str(fd, "confirm")) fail("/admin/settings", "New passwords don’t match.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  await logActivity(session, "user.password", "Changed their password");
  redirect("/admin/settings?saved=1");
}

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const s = await getSettings();
  const [demoDeals, demoRetailers] = await Promise.all([db.deal.count({ where: { isDemo: true } }), db.retailer.count({ where: { isDemo: true } })]);
  const owner = can(user.role, "users:manage");
  const admin = can(user.role, "settings:manage");
  return (
    <>
      <div className="admin-top"><div><h1>Settings</h1></div></div>
      {sp.error && <div className="notice err">{sp.error}</div>}{sp.saved && <div className="notice ok">Saved.</div>}{sp.purged && <div className="notice ok">Demo data removed ({sp.purged} deals). Logged in the activity log.</div>}
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <div className="card"><h2>Email sending</h2>
          <p className="small mb-2">When off, approved newsletters can only become drafts in Constant Contact. Turn this on to allow scheduling real sends from this admin. Each send still needs an approved campaign and a confirmation.</p>
          {owner ? <form action={saveSending}><label className="check mb-2"><input type="checkbox" name="allowScheduling" defaultChecked={s["newsletter.allowScheduling"] === "true"} /> <span>Allow scheduling newsletter sends from The Good Cart admin</span></label><button className="btn btn-outline btn-sm">Save</button></form>
            : <p className="small">Currently <strong>{s["newsletter.allowScheduling"] === "true" ? "on" : "off"}</strong>. Only the owner can change this.</p>}
        </div>
        {admin && <div className="card"><h2>Demo data</h2>
          <p className="small mb-2">{demoDeals} demo deals and {demoRetailers} demo retailers are loaded so you can preview the site. Remove them before launch.</p>
          <form action={purgeDemo} className="row"><input name="confirm" className="input" placeholder="Type REMOVE DEMO DATA" style={{ maxWidth: 240 }} /><button className="btn btn-danger btn-sm" disabled={!demoDeals && !demoRetailers}>Remove demo data</button></form></div>}
        <div className="card"><h2>Your password</h2>
          <form action={changePassword} autoComplete="off"><div className="field"><input name="current" type="password" className="input" placeholder="Current password" required /></div><div className="field"><input name="next" type="password" className="input" placeholder="New password (12+ characters)" required minLength={12} /></div><div className="field"><input name="confirm" type="password" className="input" placeholder="Confirm new password" required /></div><button className="btn btn-outline btn-sm">Change password</button></form></div>
      </div>
    </>
  );
}
