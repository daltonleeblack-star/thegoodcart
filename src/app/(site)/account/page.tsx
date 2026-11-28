import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { AuthForms } from "./AuthForms";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function AccountPage() {
  const user = await getSession();
  return (
    <>
      <header className="page-head"><div className="container">
        <span className="eyebrow">Account</span>
        <h1>{user ? `Hi${user.name ? `, ${user.name}` : ""}` : "Your Good Cart account"}</h1>
        <p className="lede mt-2">{user ? "Your saved deals and favorite stores sync to this account." : "You never need an account to browse or use deals. It's here if you want your saves on every device."}</p>
      </div></header>
      <section className="section-tight"><div className="container">
        {user ? (
          <div className="row">
            <Link className="btn btn-primary" href="/saved">View saved items</Link>
            {user.role !== "SHOPPER" && <Link className="btn btn-outline" href="/admin">Open admin</Link>}
            <form action={signOut}><button className="btn btn-ghost">Sign out</button></form>
          </div>
        ) : <AuthForms />}
      </div></section>
    </>
  );
}
