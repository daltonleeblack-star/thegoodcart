import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Flash } from "../../../_ui";
import { DealForm } from "../_form/DealForm";

export default async function NewDeal({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("deals:write");
  const sp = await searchParams;
  return (
    <>
      <div className="admin-top"><div><Link href="/admin/deals" className="small">← Deals</Link><h1>Add a deal</h1><p className="sub">Manual deals skip the import queue. Double-check codes against the retailer’s own announcement.</p></div></div>
      <Flash sp={sp} />
      <DealForm defaults={{ retailerId: sp.retailer ?? undefined }} />
    </>
  );
}
