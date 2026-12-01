import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { addDays, centsToString, fmtDate, money, sgToday, toCents } from "@/lib/format";
import { PageHeader, StatusBadge } from "@/components/ui";
import type { Batch, Bill } from "@/lib/types";

export default async function Dashboard() {
  const { supabase } = await getSessionProfile();
  const today = sgToday();
  const [{ data: bills }, { data: batches }, { data: settings }] = await Promise.all([
    supabase.from("bills").select("id,status,due_date,balance").in("status", ["awaiting_approval", "approved"]),
    supabase.from("payment_batches").select("*").order("created_at", { ascending: false }).limit(5),
    supabase.from("company_settings").select("originating_account_number").single(),
  ]);
  const b = (bills ?? []) as Pick<Bill, "status" | "due_date" | "balance">[];
  const sum = (xs: typeof b) => centsToString(xs.reduce((s, x) => s + toCents(x.balance), 0));
  const approved = b.filter((x) => x.status === "approved");
  const overdue = b.filter((x) => x.due_date < today);
  const dueSoon = b.filter((x) => x.due_date >= today && x.due_date <= addDays(today, 7));
  const awaiting = b.filter((x) => x.status === "awaiting_approval");

  const cards = [
    { label: "Ready to pay (approved)", value: money(sum(approved)), sub: `${approved.length} bills`, href: "/pay" },
    { label: "Awaiting approval", value: money(sum(awaiting)), sub: `${awaiting.length} bills`, href: "/bills?status=awaiting_approval" },
    { label: "Overdue", value: money(sum(overdue)), sub: `${overdue.length} bills`, href: "/bills?status=overdue", danger: overdue.length > 0 },
    { label: "Due in next 7 days", value: money(sum(dueSoon)), sub: `${dueSoon.length} bills`, href: "/bills" },
  ];

  return (
    <>
      <PageHeader title="Dashboard" sub={`Today: ${fmtDate(today)}`} action={<Link href="/pay" className="btn-primary">Pay outstanding bills →</Link>} />
      {!settings?.originating_account_number && (
        <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Set your UOB debit account in <Link href="/settings" className="font-semibold underline">Settings</Link> before downloading bank files.
        </div>
      )}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="card hover:border-brand">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{c.label}</div>
            <div className={`mt-2 text-2xl font-semibold tabular-nums ${c.danger ? "text-red-600" : "text-slate-900"}`}>{c.value}</div>
            <div className="text-sm text-slate-500">{c.sub}</div>
          </Link>
        ))}
      </div>
      <div className="card p-0">
        <div className="flex items-center justify-between px-5 py-3">
          <h2 className="font-semibold">Recent payment batches</h2>
          <Link href="/batches" className="text-sm text-brand">View all</Link>
        </div>
        <table className="table">
          <thead><tr><th>Batch</th><th>Value date</th><th className="num">Payments</th><th className="num">Total</th><th>Status</th></tr></thead>
          <tbody>
            {((batches ?? []) as Batch[]).map((x) => (
              <tr key={x.id}>
                <td><Link className="text-brand" href={`/batches/${x.id}`}>{x.batch_number}</Link></td>
                <td>{fmtDate(x.value_date)}</td><td className="num">{x.payment_count}</td>
                <td className="num">{money(x.total_amount)}</td><td><StatusBadge status={x.status} /></td>
              </tr>
            ))}
            {!batches?.length && <tr><td colSpan={5} className="text-center text-slate-400">No batches yet</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
