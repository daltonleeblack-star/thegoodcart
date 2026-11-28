import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/log";
import { parseCsv, parseDate } from "@/lib/affiliate/parse";
import { formatDate, formatMoney } from "@/lib/utils";
import { fail, str } from "../../_lib";

const STATUSES = ["ESTIMATED", "PENDING", "APPROVED", "PAID", "REVERSED"];
const normStatus = (s: string) => { const u = s.trim().toUpperCase(); if (STATUSES.includes(u)) return u; if (/LOCK|CLOSED|CONFIRM/.test(u)) return "APPROVED"; if (/REVERS|DECLIN|VOID|CANCEL/.test(u)) return "REVERSED"; if (/PAID/.test(u)) return "PAID"; return "PENDING"; };
const cents = (v: string | undefined) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) ? Math.round(n * 100) : null; };

async function importCsv(fd: FormData) {
  "use server";
  const user = await requireStaff("commissions:import");
  const integrationId = str(fd, "integrationId");
  const file = fd.get("file") as File | null;
  if (!integrationId || !file?.size) fail("/admin/commissions", "Pick a network and a CSV file.");
  const rows = parseCsv(await file.text());
  const batch = `csv:${new Date().toISOString().slice(0, 16)}:${file.name}`;
  let n = 0, skipped = 0;
  for (const r of rows) {
    const g = (...k: string[]) => { for (const key of k) { const hit = Object.keys(r).find((x) => x.toLowerCase().replace(/[^a-z]/g, "") === key); if (hit && r[hit]) return String(r[hit]); } return undefined; };
    const externalId = g("transactionid", "id", "actionid", "orderid");
    const commission = cents(g("commission", "commissionamount", "payout", "earnings"));
    const orderDate = parseDate(g("orderdate", "date", "eventdate", "transactiondate"));
    if (!externalId || commission === null || !orderDate) { skipped++; continue; }
    const advertiserId = g("advertiserid", "merchantid", "campaignid");
    const subId = g("subid", "clickid", "sharedid", "u1");
    const program = advertiserId ? await db.affiliateProgram.findUnique({ where: { integrationId_advertiserId: { integrationId, advertiserId } } }) : null;
    const click = subId ? await db.click.findUnique({ where: { id: subId }, select: { id: true, dealId: true } }) : null;
    const status = normStatus(g("status", "actionstatus") ?? "PENDING");
    await db.commissionRecord.upsert({
      where: { integrationId_externalId: { integrationId, externalId } },
      update: { status, commissionCents: commission, saleAmountCents: cents(g("saleamount", "amount", "orderamount")), rawData: JSON.stringify(r) },
      create: { integrationId, externalId, orderDate, commissionCents: commission, saleAmountCents: cents(g("saleamount", "amount", "orderamount")), status, retailerId: program?.retailerId, clickId: click?.id, dealId: click?.dealId, importBatch: batch, rawData: JSON.stringify(r) },
    });
    n++;
  }
  await logActivity(user, "commission.import", `Imported ${n} commission rows from ${file.name} (${skipped} skipped)`, { details: { batch } });
  redirect(`/admin/commissions?msg=${encodeURIComponent(`Imported ${n} rows, skipped ${skipped} without an ID, date or commission.`)}`);
}

export default async function Commissions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireStaff("analytics:read");
  const sp = await searchParams;
  const [totals, byRetailer, rows, integrations] = await Promise.all([
    db.commissionRecord.groupBy({ by: ["status"], _sum: { commissionCents: true, saleAmountCents: true }, _count: true }),
    db.commissionRecord.groupBy({ by: ["retailerId"], where: { status: { not: "REVERSED" } }, _sum: { commissionCents: true }, orderBy: { _sum: { commissionCents: "desc" } }, take: 10 }),
    db.commissionRecord.findMany({ orderBy: { orderDate: "desc" }, take: 100, include: { integration: { select: { name: true } }, retailer: { select: { name: true } } } }),
    db.integration.findMany({ where: { kind: "AFFILIATE" }, orderBy: { name: "asc" } }),
  ]);
  const names = Object.fromEntries((await db.retailer.findMany({ where: { id: { in: byRetailer.map((r) => r.retailerId!).filter(Boolean) } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]));
  const t = Object.fromEntries(totals.map((x) => [x.status, x]));
  return (
    <>
      <div className="admin-top"><div><h1>Commissions</h1><p className="sub">Only what networks report. Nothing here is estimated by The Good Cart.</p></div></div>
      {sp.msg && <div className="notice ok">{sp.msg}</div>}{sp.error && <div className="notice err">{sp.error}</div>}
      <div className="kpis">{STATUSES.map((s) => <div key={s} className="kpi"><div className="v">{formatMoney(t[s]?._sum.commissionCents ?? 0)}</div><div className="l">{s.toLowerCase()} · {t[s]?._count ?? 0} orders</div></div>)}</div>
      <div className="split">
        <div className="card tbl-wrap"><h2>Recent transactions</h2>{rows.length === 0 ? <p className="small muted">No commissions yet. They arrive from connected networks daily, or upload a report.</p> : <table className="tbl"><thead><tr><th>Date</th><th>Network</th><th>Retailer</th><th>Sale</th><th>Commission</th><th>Status</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="small">{formatDate(r.orderDate)}</td><td className="small">{r.integration?.name}</td><td className="small">{r.retailer?.name ?? "—"}</td><td>{r.saleAmountCents !== null ? formatMoney(r.saleAmountCents) : "—"}</td><td>{formatMoney(r.commissionCents)}</td><td><span className={`status ${r.status}`}>{r.status}</span></td></tr>)}</tbody></table>}</div>
        <aside className="stack">
          <div className="card"><h2>Upload a network report</h2>
            <form action={importCsv} encType="multipart/form-data"><div className="field"><select name="integrationId" className="select" required defaultValue=""><option value="" disabled>Network…</option>{integrations.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
              <div className="field"><input type="file" name="file" accept=".csv,text/csv" className="input" required /></div><button className="btn btn-outline btn-sm">Import</button>
              <p className="hint">Needs a transaction ID, order date and commission column. Status, sale amount, advertiser ID and sub ID are used when present. Re-uploading updates rows instead of duplicating them.</p></form></div>
          <div className="card"><h2>Top retailers</h2>{byRetailer.length ? <ol className="small">{byRetailer.map((r) => <li key={r.retailerId ?? "none"}>{names[r.retailerId ?? ""] ?? "Unmatched"}: {formatMoney(r._sum.commissionCents ?? 0)}</li>)}</ol> : <p className="small muted">No data yet.</p>}</div>
        </aside>
      </div>
    </>
  );
}
