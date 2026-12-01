import Link from "next/link";
import { notFound } from "next/navigation";
import { canApprove, getSessionProfile } from "@/lib/auth";
import { BillForm } from "@/components/BillForm";
import { Flash, PageHeader, StatusBadge } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import { fmtDate, fmtDateTime, money, sgToday } from "@/lib/format";
import type { Bill } from "@/lib/types";
import { saveBill, setBillStatus } from "../actions";

export default async function BillDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase, profile } = await getSessionProfile();
  const [{ data: bill }, { data: suppliers }, { data: payments }] = await Promise.all([
    supabase.from("bills").select("*, suppliers(name)").eq("id", id).single(),
    supabase.from("suppliers").select("id,name").order("name"),
    supabase.from("payments").select("id,amount,status,paid_at,failure_reason,created_at,payment_batches(id,batch_number,value_date)").eq("bill_id", id).order("created_at"),
  ]);
  if (!bill) notFound();
  const b = bill as Bill;
  const locked = (payments ?? []).some((p) => ["pending", "exported", "paid"].includes(p.status));
  const approver = canApprove(profile);
  const here = `/bills/${id}`;

  const statusBtn = (status: string, label: string, cls = "btn-secondary") => (
    <form action={setBillStatus}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} /><input type="hidden" name="return_to" value={here} />
      <button className={cls}>{label}</button>
    </form>
  );

  return (
    <div className="max-w-4xl">
      <PageHeader title={`Bill ${b.bill_number}`} sub={`${b.suppliers?.name} · Balance ${money(b.balance)}`}
        action={<div className="flex flex-wrap items-center gap-2"><StatusBadge status={b.status} />
          {b.status === "draft" && statusBtn("awaiting_approval", "Submit for approval")}
          {approver && ["draft", "awaiting_approval"].includes(b.status) && statusBtn("approved", "Approve", "btn-primary")}
          {b.status === "approved" && !locked && statusBtn("awaiting_approval", "Unapprove")}
          {["draft", "awaiting_approval", "approved"].includes(b.status) && !locked && statusBtn("void", "Void", "btn-danger")}
        </div>} />
      <Flash error={f.error} ok={f.ok} />
      {b.approved_at && <p className="mb-4 text-sm text-slate-500">Approved {fmtDateTime(b.approved_at)}</p>}
      {b.status !== "void" && b.status !== "paid" ? (
        <BillForm bill={b} suppliers={suppliers ?? []} action={saveBill} canApprove={approver} today={sgToday()} locked={locked} />
      ) : (
        <div className="card grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div><div className="label">Invoice date</div>{fmtDate(b.bill_date)}</div>
          <div><div className="label">Due</div>{fmtDate(b.due_date)}</div>
          <div><div className="label">Total</div>{money(b.total)}</div>
          <div><div className="label">Paid</div>{money(b.amount_paid)}</div>
        </div>
      )}
      <h2 className="mb-2 mt-8 font-semibold">Payment history</h2>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Batch</th><th>Value date</th><th className="num">Amount</th><th>Status</th><th>Paid at</th></tr></thead>
          <tbody>
            {(payments ?? []).map((p) => {
              const batch = p.payment_batches as unknown as { id: string; batch_number: string; value_date: string } | null;
              return (
                <tr key={p.id}>
                  <td>{batch && <Link className="text-brand" href={`/batches/${batch.id}`}>{batch.batch_number}</Link>}</td>
                  <td>{fmtDate(batch?.value_date)}</td><td className="num">{money(p.amount)}</td>
                  <td><StatusBadge status={p.status} />{p.failure_reason && <div className="text-xs text-red-600">{p.failure_reason}</div>}</td>
                  <td>{fmtDateTime(p.paid_at)}</td>
                </tr>
              );
            })}
            {!payments?.length && <tr><td colSpan={5} className="text-center text-slate-400">No payments yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
