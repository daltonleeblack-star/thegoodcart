import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { Flash } from "../../../_ui";
import { RetailerForm } from "../_RetailerForm";

export default async function NewRetailer({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("retailers:write");
  return (<><div className="admin-top"><div><Link href="/admin/retailers" className="small">← Retailers</Link><h1>Add a retailer</h1></div></div><Flash sp={await searchParams} /><RetailerForm /></>);
}
