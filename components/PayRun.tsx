"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { centsToString, fmtDate, money, toCents } from "@/lib/format";
import { createBatch } from "@/app/(app)/pay/actions";

export type PayableBill = {
  id: string; bill_number: string; due_date: string; balance: string;
  supplier: string; account: string; bic: string; method: string; overdue: boolean;
};

export function PayRun({ bills, today, ready }: { bills: PayableBill[]; today: string; ready: boolean }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(bills.map((b) => b.id)));
  const [valueDate, setValueDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen = useMemo(() => bills.filter((b) => selected.has(b.id)), [bills, selected]);
  const total = centsToString(chosen.reduce((s, b) => s + toCents(b.balance), 0));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const all = chosen.length === bills.length;

  function run() {
    setError(null);
    if (!confirm(`Create batch of ${chosen.length} payments totalling ${money(total)} for value date ${fmtDate(valueDate)}, and download the UOB file?`)) return;
    start(async () => {
      const res = await createBatch(chosen.map((b) => b.id), valueDate);
      if (res.error || !res.batchId) { setError(res.error ?? "Failed"); return; }
      const a = document.createElement("a");
      a.href = `/api/batches/${res.batchId}/export`;
      a.download = "";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => router.push(`/batches/${res.batchId}?ok=${encodeURIComponent("Batch created and UOB file downloaded. Upload it in UOB Infinity, then mark the batch as paid once approved.")}`), 800);
    });
  }

  return (
    <div>
      {error && <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      <div className="card mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-6">
          <div><div className="label">Selected</div><div className="text-lg font-semibold">{chosen.length} of {bills.length} bills</div></div>
          <div><div className="label">Total to pay</div><div className="text-2xl font-semibold tabular-nums">{money(total)}</div></div>
          <div><label className="label">Value (payment) date</label>
            <input type="date" className="input" min={today} value={valueDate} onChange={(e) => setValueDate(e.target.value)} /></div>
        </div>
        <button className="btn-primary px-5 py-3 text-base" disabled={!ready || pending || chosen.length === 0} onClick={run}>
          {pending ? "Preparing…" : "⬇ Create batch & download UOB Excel"}
        </button>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr>
            <th><input type="checkbox" checked={all} onChange={() => setSelected(all ? new Set() : new Set(bills.map((b) => b.id)))} /></th>
            <th>Supplier</th><th>Invoice no.</th><th>Due</th><th>Pay to</th><th>Method</th><th className="num">Amount</th>
          </tr></thead>
          <tbody>
            {bills.map((b) => (
              <tr key={b.id} className={selected.has(b.id) ? "" : "opacity-50"}>
                <td><input type="checkbox" checked={selected.has(b.id)} onChange={() => toggle(b.id)} /></td>
                <td className="font-medium">{b.supplier}</td>
                <td>{b.bill_number}</td>
                <td className={b.overdue ? "font-medium text-red-600" : ""}>{fmtDate(b.due_date)}</td>
                <td className="font-mono text-xs">{b.bic}<br />{b.account}</td>
                <td>{b.method}</td>
                <td className="num font-medium">{money(b.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
