"use client";
import { useMemo, useState } from "react";
import { saveInvoice } from "@/app/(app)/invoices/actions";
import { calcTotals, dayTypeFor, hoursBetween, rateFor, safeCents } from "@/lib/invoice";
import { centsToString, money, sgToday } from "@/lib/format";
import type { Invoice, YachtAddon, YachtAmenity, YachtRate } from "@/lib/types";

export type YachtOption = {
  id: string; name: string; supplier: string; max_pax: number | null; base_hours: string | null;
  rates: YachtRate[]; amenities: YachtAmenity[]; addons: YachtAddon[];
};
type Line = { line_type: "priced" | "included" | "complimentary"; description: string; quantity: string; amount: string };

const t5 = (t: string | null | undefined) => (t ? t.slice(0, 5) : "");

export function InvoiceForm({ yachts, invoice }: { yachts: YachtOption[]; invoice?: Invoice }) {
  const [f, setF] = useState({
    invoice_date: invoice?.invoice_date ?? sgToday(),
    client_company: invoice?.client_company ?? "", client_address: invoice?.client_address ?? "",
    client_contact: invoice?.client_contact ?? "", client_mobile: invoice?.client_mobile ?? "",
    client_email: invoice?.client_email ?? "", client_ref: invoice?.client_ref ?? "",
    yacht_id: invoice?.yacht_id ?? "", yacht_name: invoice?.yacht_name ?? "",
    charter_date: invoice?.charter_date ?? "", start_time: t5(invoice?.start_time), end_time: t5(invoice?.end_time),
    guests: invoice?.guests ? String(invoice.guests) : "", holiday: false,
    service_pct: invoice?.service_pct ?? "10", discount: invoice?.discount && Number(invoice.discount) > 0 ? invoice.discount : "",
    notes: invoice?.notes ?? "",
  });
  const [lines, setLines] = useState<Line[]>(
    (invoice?.invoice_lines ?? []).slice().sort((a, b) => a.position - b.position)
      .map((l) => ({ line_type: l.line_type, description: l.description, quantity: l.quantity ?? "", amount: l.amount ?? "" })));
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const yacht = yachts.find((y) => y.id === f.yacht_id);
  const guests = Number(f.guests) || 0;
  const day = dayTypeFor(f.charter_date, f.holiday);
  const hours = hoursBetween(f.start_time, f.end_time);
  const match = yacht && guests ? rateFor(yacht.rates, guests, day) : null;

  function buildFromYacht() {
    if (!yacht) return;
    const price = match?.price ?? "";
    const charter: Line = { line_type: "priced", description: `${yacht.name}`, quantity: guests ? `${guests} pax` : "", amount: price };
    const comp: Line[] = yacht.amenities.slice().sort((a, b) => a.position - b.position)
      .map((a) => ({ line_type: "complimentary", description: a.name, quantity: a.quantity, amount: "" }));
    const keep = lines.filter((l) => l.line_type !== "complimentary" && !(l.line_type === "priced" && l.description === charter.description));
    setLines([charter, ...keep, ...comp]);
  }
  function pickYacht(id: string) {
    const y = yachts.find((x) => x.id === id);
    setF((p) => ({ ...p, yacht_id: id, yacht_name: y?.name ?? "" }));
  }
  const setLine = (i: number, k: keyof Line, v: string) => setLines((p) => p.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const move = (i: number, d: number) => setLines((p) => { const n = p.slice(); const j = i + d; if (j < 0 || j >= n.length) return p; [n[i], n[j]] = [n[j], n[i]]; return n; });

  const totals = useMemo(() => calcTotals(
    lines.filter((l) => l.line_type === "priced").map((l) => safeCents(l.amount.trim())),
    Number(f.service_pct) || 0, safeCents(f.discount.trim())), [lines, f.service_pct, f.discount]);

  const payload = JSON.stringify({
    ...f, hours: hours ?? "", lines,
  });
  const inp = "input";
  return (
    <form action={saveInvoice} className="space-y-6">
      {invoice && <input type="hidden" name="id" value={invoice.id} />}
      <input type="hidden" name="payload" value={payload} />

      <section className="card grid gap-4 md:grid-cols-2">
        <h2 className="md:col-span-2 font-semibold">Billing details (client)</h2>
        <div className="md:col-span-2"><label className="label">Company name *</label><input className={inp} required value={f.client_company} onChange={(e) => set("client_company", e.target.value)} /></div>
        <div className="md:col-span-2"><label className="label">Company address</label><input className={inp} value={f.client_address} onChange={(e) => set("client_address", e.target.value)} /></div>
        <div><label className="label">Contact person</label><input className={inp} value={f.client_contact} onChange={(e) => set("client_contact", e.target.value)} /></div>
        <div><label className="label">Mobile number</label><input className={inp} value={f.client_mobile} onChange={(e) => set("client_mobile", e.target.value)} /></div>
        <div><label className="label">Email</label><input type="email" className={inp} value={f.client_email} onChange={(e) => set("client_email", e.target.value)} /></div>
        <div><label className="label">Client PO / reference</label><input className={inp} value={f.client_ref} onChange={(e) => set("client_ref", e.target.value)} /></div>
        <div><label className="label">Invoice date</label><input type="date" className={inp} value={f.invoice_date} onChange={(e) => set("invoice_date", e.target.value)} required /></div>
        <div className="self-end text-sm text-slate-500">{invoice ? <>Invoice no. <b className="text-slate-900">{invoice.invoice_no}</b></> : "Invoice number is assigned automatically when you save."}</div>
      </section>

      <section className="card grid gap-4 md:grid-cols-3">
        <h2 className="md:col-span-3 font-semibold">Charter</h2>
        <div className="md:col-span-2"><label className="label">Yacht *</label>
          <select className={inp} value={f.yacht_id} onChange={(e) => pickYacht(e.target.value)} required={!invoice || !!invoice.yacht_id}>
            <option value="">Select yacht…</option>
            {yachts.map((y) => <option key={y.id} value={y.id}>{y.name} — {y.supplier}</option>)}
          </select>
          {yachts.length === 0 && <p className="mt-1 text-xs text-amber-700">No yachts yet. Add yachts under Suppliers → Edit first.</p>}
        </div>
        <div><label className="label">Number of guests *</label><input type="number" min={1} className={inp} required value={f.guests} onChange={(e) => set("guests", e.target.value)} />
          {yacht?.max_pax && guests > yacht.max_pax && <p className="mt-1 text-xs text-amber-700">Above this yacht&apos;s max of {yacht.max_pax}.</p>}</div>
        <div><label className="label">Charter date</label><input type="date" className={inp} value={f.charter_date} onChange={(e) => set("charter_date", e.target.value)} /></div>
        <div><label className="label">Start time</label><input type="time" className={inp} value={f.start_time} onChange={(e) => set("start_time", e.target.value)} /></div>
        <div><label className="label">End time {hours ? `(${hours} hours)` : ""}</label><input type="time" className={inp} value={f.end_time} onChange={(e) => set("end_time", e.target.value)} /></div>
        <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" checked={f.holiday} onChange={(e) => set("holiday", e.target.checked)} /> Public holiday / eve (uses the holiday rate)</label>
        <div className="md:col-span-3 flex flex-wrap items-center gap-3 text-sm">
          <button type="button" className="btn-secondary" disabled={!yacht} onClick={buildFromYacht}>Fill charter price &amp; complimentary items from yacht</button>
          {match && (match.price
            ? <span className="text-slate-600">{guests} guests · {day} → <b>{money(match.price)}</b> ({match.tier!.min_pax}–{match.tier!.max_pax} pax tier)</span>
            : <span className="text-amber-700">{match.tier ? `No ${day} price set for the ${match.tier.min_pax}–${match.tier.max_pax} tier.` : `No pricing tier covers ${guests} guests.`} Enter the price manually.</span>)}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Items</h2>
        {lines.length === 0 && <p className="text-sm text-slate-500">No lines yet. Choose a yacht and click “Fill…”, or add lines below.</p>}
        {lines.map((l, i) => (
          <div key={i} className="flex flex-wrap items-start gap-2 rounded-md border border-slate-200 p-2">
            <select className="input w-36 shrink-0" value={l.line_type} onChange={(e) => setLine(i, "line_type", e.target.value)}>
              <option value="priced">Priced</option><option value="included">Included</option><option value="complimentary">Complimentary</option>
            </select>
            <textarea className="input min-w-[16rem] flex-1" rows={l.description.split("\n").length > 1 ? Math.min(8, l.description.split("\n").length) : 1}
              placeholder="Description" value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} />
            <input className="input w-28 shrink-0" placeholder="Quantity" value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} />
            {l.line_type === "priced"
              ? <input className="input w-32 shrink-0" inputMode="decimal" placeholder="Amount S$" value={l.amount} onChange={(e) => setLine(i, "amount", e.target.value)} />
              : <span className="w-32 shrink-0 px-2 py-2 text-xs text-slate-400">{l.line_type === "complimentary" ? "Complimentary" : "Included"}</span>}
            <div className="flex shrink-0 gap-1 text-xs text-slate-400">
              <button type="button" className="hover:text-slate-800" onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="hover:text-slate-800" onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="hover:text-red-600" onClick={() => setLines((p) => p.filter((_, j) => j !== i))}>Remove</button>
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary btn-sm" onClick={() => setLines((p) => [...p, { line_type: "priced", description: "", quantity: "1 Unit", amount: "" }])}>+ Custom line</button>
          {yacht && yacht.addons.length > 0 && (
            <select className="input w-64" value="" onChange={(e) => {
              const a = yacht.addons.find((x) => (x.id ?? x.name) === e.target.value);
              if (a) setLines((p) => [...p, { line_type: "priced", description: a.name, quantity: a.unit_label, amount: a.price ?? "" }]);
            }}>
              <option value="">+ Add-on from this yacht…</option>
              {yacht.addons.map((a) => <option key={a.id ?? a.name} value={a.id ?? a.name}>{a.name}{a.price ? ` — ${money(a.price)}` : ""}</option>)}
            </select>
          )}
          {yacht && yacht.addons.length === 0 && <span className="text-xs text-slate-400">This yacht has no add-ons yet (Suppliers → Edit).</span>}
        </div>
      </section>

      <section className="card grid gap-4 md:grid-cols-3">
        <div><label className="label">Service charge %</label><input className={inp} inputMode="decimal" value={f.service_pct} onChange={(e) => set("service_pct", e.target.value)} /></div>
        <div><label className="label">Exclusive Yacht Luxe discount (S$)</label><input className={inp} inputMode="decimal" value={f.discount} onChange={(e) => set("discount", e.target.value)} /></div>
        <div className="md:col-span-3"><label className="label">Internal notes (not printed)</label><textarea className={inp} rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></div>
        <dl className="md:col-span-3 ml-auto w-full max-w-sm space-y-1 text-sm">
          <div className="flex justify-between"><dt>Sub-total</dt><dd className="tabular-nums">{money(centsToString(totals.sub))}</dd></div>
          <div className="flex justify-between"><dt>Service charge ({f.service_pct || 0}%)</dt><dd className="tabular-nums">{money(centsToString(totals.svc))}</dd></div>
          <div className="flex justify-between"><dt>Price before discount</dt><dd className="tabular-nums">{money(centsToString(totals.before))}</dd></div>
          <div className="flex justify-between"><dt>Discount</dt><dd className="tabular-nums">−{money(centsToString(safeCents(f.discount.trim())))}</dd></div>
          <div className="flex justify-between border-t pt-1 text-base font-semibold"><dt>Total due</dt><dd className="tabular-nums">{money(centsToString(totals.total))}</dd></div>
        </dl>
      </section>
      <div className="flex justify-end"><button className="btn-primary">{invoice ? "Save changes" : "Create invoice"}</button></div>
    </form>
  );
}
