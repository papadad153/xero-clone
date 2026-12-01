import Link from "next/link";
import { canApprove, getSessionProfile } from "@/lib/auth";
import { centsToString, fmtDate, money, sgToday, toCents } from "@/lib/format";
import { Empty, Flash, LinkButton, PageHeader, StatusBadge } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { Bill } from "@/lib/types";
import { setBillStatus } from "./actions";

const TABS = [
  { key: "outstanding", label: "Outstanding" },
  { key: "awaiting_approval", label: "Awaiting approval" },
  { key: "approved", label: "Approved" },
  { key: "overdue", label: "Overdue" },
  { key: "draft", label: "Draft" },
  { key: "paid", label: "Paid" },
  { key: "void", label: "Void" },
  { key: "all", label: "All" },
];

export default async function BillsPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const tab = f.get("status") ?? "outstanding";
  const q = (f.get("q") ?? "").trim();
  const { supabase, profile } = await getSessionProfile();
  const today = sgToday();

  let query = supabase.from("bills").select("*, suppliers(name)").order("due_date").limit(500);
  if (tab === "outstanding") query = query.in("status", ["awaiting_approval", "approved"]);
  else if (tab === "overdue") query = query.in("status", ["awaiting_approval", "approved"]).lt("due_date", today);
  else if (tab !== "all") query = query.eq("status", tab);
  if (q) query = query.or(`bill_number.ilike.%${q.replace(/[%,()]/g, "")}%,reference.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  const bills = (data ?? []) as Bill[];
  const total = centsToString(bills.reduce((s, b) => s + toCents(b.balance), 0));
  const approver = canApprove(profile);
  const returnTo = `/bills?status=${tab}`;

  return (
    <>
      <PageHeader title="Bills" sub="Supplier invoices to pay" action={<LinkButton href="/bills/new">+ New bill</LinkButton>} />
      <Flash error={f.error} ok={f.ok} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <Link key={t.key} href={`/bills?status=${t.key}`}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === t.key ? "bg-brand text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}>{t.label}</Link>
          ))}
        </div>
        <form className="flex gap-2"><input type="hidden" name="status" value={tab} />
          <input name="q" defaultValue={q} placeholder="Search invoice no. / ref" className="input w-56" /><button className="btn-secondary">Search</button></form>
      </div>

      {bills.length === 0 ? <Empty>No bills here.</Empty> : (
        <form action={setBillStatus} className="card overflow-x-auto p-0">
          <input type="hidden" name="return_to" value={returnTo} />
          {approver && tab === "awaiting_approval" && (
            <div className="flex items-center justify-between border-b px-4 py-2">
              <span className="text-sm text-slate-500">Tick bills, then approve them in one go.</span>
              <button name="status" value="approved" className="btn-primary btn-sm">Approve selected</button>
            </div>
          )}
          <table className="table">
            <thead><tr>
              {approver && tab === "awaiting_approval" && <th></th>}
              <th>Supplier</th><th>Invoice no.</th><th>Invoice date</th><th>Due</th><th className="num">Total</th><th className="num">Balance</th><th>Status</th><th></th>
            </tr></thead>
            <tbody>
              {bills.map((b) => {
                const overdue = ["approved", "awaiting_approval"].includes(b.status) && b.due_date < today;
                return (
                  <tr key={b.id}>
                    {approver && tab === "awaiting_approval" && <td><input type="checkbox" name="id" value={b.id} /></td>}
                    <td>{b.suppliers?.name}</td>
                    <td><Link className="font-medium text-brand" href={`/bills/${b.id}`}>{b.bill_number}</Link>{b.reference && <div className="text-xs text-slate-400">{b.reference}</div>}</td>
                    <td>{fmtDate(b.bill_date)}</td>
                    <td className={overdue ? "font-medium text-red-600" : ""}>{fmtDate(b.due_date)}{overdue && " · overdue"}</td>
                    <td className="num">{money(b.total)}</td>
                    <td className="num font-medium">{money(b.balance)}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td className="text-right">
                      {approver && b.status === "awaiting_approval" && tab !== "awaiting_approval" && (
                        <button formAction={async (fd: FormData) => { "use server"; fd.set("status", "approved"); fd.delete("id"); fd.append("id", b.id); await setBillStatus(fd); }}
                          className="btn-secondary btn-sm">Approve</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={approver && tab === "awaiting_approval" ? 6 : 5} className="text-right font-semibold">Total balance</td><td className="num font-semibold">{money(total)}</td><td colSpan={2}></td></tr></tfoot>
          </table>
        </form>
      )}
    </>
  );
}
