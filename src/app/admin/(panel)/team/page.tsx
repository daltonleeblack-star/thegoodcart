import { randomBytes } from "node:crypto";
import { Fragment } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { STAFF_ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { fail, str } from "../../_lib";

const ROLE_HELP: Record<string, string> = { OWNER: "Everything, including team and sending authorization", ADMIN: "Integrations, automation, newsletter approval, settings", EDITOR: "Deals, retailers, content, homepage", ANALYST: "Read-only dashboards and analytics" };

async function addMember(fd: FormData) {
  "use server";
  const user = await requireStaff("users:manage");
  const email = str(fd, "email")?.toLowerCase();
  const role = str(fd, "role") ?? "EDITOR";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("/admin/team", "Enter a valid email.");
  if (!STAFF_ROLES.includes(role as never)) fail("/admin/team", "Unknown role.");
  if (await db.user.findUnique({ where: { email } })) fail("/admin/team", "That email already has an account. Change its role below.");
  const temp = randomBytes(9).toString("base64url");
  await db.user.create({ data: { email, name: str(fd, "name"), role, passwordHash: await hashPassword(temp) } });
  await logActivity(user, "user.create", `Added ${email} as ${role}`);
  // Shown once from a 60-second cookie so the password never lands in URLs, history or server logs.
  (await cookies()).set("gc_temp_pw", JSON.stringify({ email, temp }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", maxAge: 60, path: "/admin/team" });
  redirect("/admin/team?created=1");
}

async function updateMember(fd: FormData) {
  "use server";
  const user = await requireStaff("users:manage");
  const id = str(fd, "id")!;
  const role = str(fd, "role")!;
  const active = str(fd, "active") !== "0";
  const target = await db.user.findUniqueOrThrow({ where: { id } });
  if (id === user.id && (role !== "OWNER" || !active)) fail("/admin/team", "You can’t demote or deactivate yourself.");
  if (target.role === "OWNER" && (role !== "OWNER" || !active) && (await db.user.count({ where: { role: "OWNER", isActive: true } })) <= 1) fail("/admin/team", "Keep at least one active owner.");
  await db.user.update({ where: { id }, data: { role, isActive: active } });
  await logActivity(user, "user.update", `Set ${target.email} to ${role}${active ? "" : " (deactivated)"}`, { details: { before: { role: target.role, isActive: target.isActive } } });
  redirect("/admin/team?saved=1");
}

export default async function Team({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("users:manage");
  const sp = await searchParams;
  const raw = sp.created ? (await cookies()).get("gc_temp_pw")?.value : undefined;
  let created: { email: string; temp: string } | null = null;
  try { created = raw ? JSON.parse(raw) : null; } catch { created = null; }
  const users = await db.user.findMany({ where: { role: { in: STAFF_ROLES } }, orderBy: { createdAt: "asc" } });
  const shoppers = await db.user.count({ where: { role: "SHOPPER" } });
  return (
    <>
      <div className="admin-top"><div><h1>Team</h1><p className="sub">{users.length} staff · {shoppers} shopper accounts. Every permission is checked on the server.</p></div></div>
      {sp.error && <div className="notice err">{sp.error}</div>}{sp.saved && <div className="notice ok">Saved.</div>}
      {created && <div className="notice ok">Added {created.email}. Temporary password: <code>{created.temp}</code>. Share it privately; it isn’t shown again. They can change it with <code>npm run create-admin</code> or you can reset it the same way.</div>}
      <div className="split">
        <div className="card tbl-wrap"><table className="tbl"><thead><tr><th>Person</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead>
          <tbody>{users.map((u) => <tr key={u.id}><td>{u.name ?? u.email}<div className="small muted">{u.email}{u.isActive ? "" : " · deactivated"}</div></td><td colSpan={3}>
            <form action={updateMember} className="row"><input type="hidden" name="id" value={u.id} />
              <select name="role" className="select" defaultValue={u.role} style={{ width: "auto" }}>{STAFF_ROLES.map((r) => <option key={r}>{r}</option>)}</select>
              <select name="active" className="select" defaultValue={u.isActive ? "1" : "0"} style={{ width: "auto" }}><option value="1">Active</option><option value="0">Deactivated</option></select>
              <span className="small muted">{u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}</span><button className="btn btn-outline btn-sm">Save</button></form></td></tr>)}</tbody></table></div>
        <aside className="stack">
          <div className="card"><h2>Add a teammate</h2><form action={addMember}><div className="field"><input name="email" type="email" className="input" placeholder="Email" required /></div><div className="field"><input name="name" className="input" placeholder="Name" /></div><div className="field"><select name="role" className="select" defaultValue="EDITOR">{STAFF_ROLES.map((r) => <option key={r}>{r}</option>)}</select></div><button className="btn btn-primary btn-sm">Add</button></form></div>
          <div className="card"><h2>Roles</h2><dl className="dl">{Object.entries(ROLE_HELP).map(([r, h]) => <Fragment key={r}><dt>{r}</dt><dd>{h}</dd></Fragment>)}</dl></div>
        </aside>
      </div>
    </>
  );
}
