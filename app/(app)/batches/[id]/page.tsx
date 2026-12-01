import Link from "next/link";
import { notFound } from "next/navigation";
import { canApprove, getSessionProfile } from "@/lib/auth";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import { Flash, PageHeader, StatusBadge } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { Batch, Payment } from "@/lib/types";
import { cancelBatch, markBatchPaid, markPaymentFailed } from "../actions";

export default async function BatchDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase, profile } = await getSessionProfile();
  const [{ data: batch }, { data: payments }] = await Promise.all([
    supabase.from("payment_batches").select("*").eq("id", id).single(),
    supabase.from("payments").select("*, bills(id,bill_number)").eq("batch_id", id).order("created_at").order("id"),
  ]);
  if (!batch) notFound();
  const b = batch as Batch;
  const rows = (payments ?? []) as (Payment & { bills: { id: string; bill_number: string } | null })[];
  const approver = canApprove(profile);

  return (
    <div>
      <PageHeader title={b.batch_number} sub={`Value date ${fmtDate(b.value_date)} · ${b.payment_count} payments · ${money(b.total_amount)}`}
        action={<StatusBadge status={b.status} />} />
      <Flash error={f.error} ok={f.ok} />

      <div className="card mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm md:grid-cols-4">
          <div><span className="label">Debit account</span>{b.originating_account_number ?? "—"}</div>
          <div><span className="label">Downloaded</span>{fmtDateTime(b.exported_at)}</div>
          <div><span className="label">Paid</span>{fmtDateTime(b.paid_at)}</div>
          <div><span className="label">File</span><span className="break-all">{b.file_name ?? "—"}</span></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {b.status !== "cancelled" && <a href={`/api/batches/${b.id}/export`} className="btn-secondary">⬇ {b.status === "draft" ? "Download UOB Excel" : "Download again"}</a>}
          {b.status === "exported" && approver && (
            <form action={markBatchPaid}><input type="hidden" name="id" value={b.id} />
              <button className="btn-primary">✓ Mark as paid (UOB approved)</button></form>
          )}
          {(b.status === "draft" || b.status === "exported") && (
            <form action={cancelBatch}><input type="hidden" name="id" value={b.id} />
              <button className="btn-danger">Cancel batch</button></form>
          )}
        </div>
      </div>
      {b.status === "exported" && (
        <p className="mb-4 rounded-md bg-violet-50 px-4 py-3 text-sm text-violet-800">
          Upload this file in UOB Infinity and get it approved there. Check UOB&apos;s total (<b>{money(b.total_amount)}</b>) and count (<b>{b.payment_count}</b>) match before approving.
          Then click <b>Mark as paid</b>{!approver && " (an approver must do this)"}. If UOB rejects a single payment, mark just that one as failed below.
        </p>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>#</th><th>Payee (as in file)</th><th>Bank / account</th><th>Method</th><th>Reference</th><th className="num">Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p.id}>
                <td>{i + 1}</td>
                <td className="font-medium">{p.payee_name}{p.payee_email && <div className="text-xs text-slate-400">{p.payee_email}</div>}</td>
                <td className="font-mono text-xs">{p.payee_bank_bic}<br />{p.payee_account_number}</td>
                <td>{p.payment_method}</td>
                <td>{p.bills ? <Link className="text-brand" href={`/bills/${p.bills.id}`}>{p.payment_reference}</Link> : p.payment_reference}</td>
                <td className="num font-medium">{money(p.amount)}</td>
                <td><StatusBadge status={p.status} />{p.failure_reason && <div className="text-xs text-red-600">{p.failure_reason}</div>}</td>
                <td>
                  {approver && (p.status === "exported" || p.status === "paid") && (
                    <form action={markPaymentFailed} className="flex gap-1">
                      <input type="hidden" name="batch_id" value={b.id} /><input type="hidden" name="payment_id" value={p.id} />
                      <input name="reason" placeholder="Reason" className="input w-28 py-1 text-xs" />
                      <button className="btn-danger btn-sm">Failed</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={5} className="text-right font-semibold">Control total</td><td className="num font-semibold">{money(b.total_amount)}</td><td colSpan={2}></td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
