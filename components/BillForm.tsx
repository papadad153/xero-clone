"use client";
import { useState } from "react";
import type { Bill, Supplier } from "@/lib/types";

const GST_RATE = 0.09; // Singapore GST 9% (from 1 Jan 2024)

export function BillForm({ bill, suppliers, action, canApprove, today, locked }: {
  bill?: Bill; suppliers: Pick<Supplier, "id" | "name">[]; action: (fd: FormData) => void;
  canApprove: boolean; today: string; locked?: boolean;
}) {
  const [subtotal, setSubtotal] = useState(bill?.subtotal ?? "");
  const [gst, setGst] = useState(bill?.gst_amount ?? "0.00");
  const total = (Number(subtotal || 0) + Number(gst || 0)).toFixed(2);
  const addGst = () => setGst((Math.round(Number(subtotal || 0) * GST_RATE * 100) / 100).toFixed(2));

  return (
    <form action={action} className="card grid gap-4 md:grid-cols-2">
      {bill && <input type="hidden" name="id" value={bill.id} />}
      <div className="md:col-span-2">
        <label className="label">Supplier *</label>
        <select name="supplier_id" className="input" required defaultValue={bill?.supplier_id ?? ""} disabled={locked}>
          <option value="" disabled>Select supplier…</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {locked && <input type="hidden" name="supplier_id" value={bill?.supplier_id} />}
      </div>
      <div><label className="label">Supplier invoice no. *</label><input name="bill_number" className="input" required defaultValue={bill?.bill_number} readOnly={locked} /></div>
      <div><label className="label">Reference / PO</label><input name="reference" className="input" defaultValue={bill?.reference ?? ""} /></div>
      <div><label className="label">Invoice date *</label><input name="bill_date" type="date" className="input" required defaultValue={bill?.bill_date ?? today} /></div>
      <div><label className="label">Due date *</label><input name="due_date" type="date" className="input" required defaultValue={bill?.due_date ?? today} /></div>
      <div><label className="label">Amount before GST (SGD) *</label>
        <input name="subtotal" className="input text-right tabular-nums" required inputMode="decimal" pattern="[0-9,]+(\.[0-9]{1,2})?"
          value={subtotal} onChange={(e) => setSubtotal(e.target.value)} readOnly={locked} /></div>
      <div><label className="label">GST (SGD)</label>
        <div className="flex gap-2">
          <input name="gst_amount" className="input text-right tabular-nums" inputMode="decimal" pattern="[0-9,]+(\.[0-9]{1,2})?"
            value={gst} onChange={(e) => setGst(e.target.value)} readOnly={locked} />
          {!locked && <button type="button" onClick={addGst} className="btn-secondary whitespace-nowrap">+9%</button>}
        </div></div>
      <div className="md:col-span-2 flex items-center justify-between rounded-md bg-slate-50 px-4 py-3">
        <span className="text-sm text-slate-500">Total payable (must match supplier invoice)</span>
        <span className="text-xl font-semibold tabular-nums">S${Number(total).toLocaleString("en-SG", { minimumFractionDigits: 2 })}</span>
      </div>
      <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" className="input" rows={2} defaultValue={bill?.notes ?? ""} /></div>
      {locked && <p className="md:col-span-2 text-sm text-amber-700">This bill has payments, so supplier, number and amounts are locked.</p>}
      <div className="md:col-span-2 flex flex-wrap justify-end gap-2">
        {bill ? (
          <button className="btn-primary">Save changes</button>
        ) : (
          <>
            <button name="intent" value="draft" className="btn-secondary">Save as draft</button>
            <button name="intent" value="submit" className="btn-primary">Submit for approval</button>
            {canApprove && <button name="intent" value="approve" className="btn-primary">Save &amp; approve</button>}
          </>
        )}
      </div>
    </form>
  );
}
