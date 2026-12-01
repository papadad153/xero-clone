"use client";
import { useState } from "react";
import type { Yacht } from "@/lib/types";
import { saveYacht, deleteYacht } from "@/app/(app)/suppliers/yacht-actions";

type Row = { min: string; max: string; wd: string; we: string; ph: string };
type Ad = { name: string; unit: string; price: string };
type Am = { name: string; qty: string };
const blank = (): Row => ({ min: "", max: "", wd: "", we: "", ph: "" });

export function YachtEditor({ supplierId, yacht }: { supplierId: string; yacht?: Yacht }) {
  const [rows, setRows] = useState<Row[]>(() => {
    const r = (yacht?.yacht_rates ?? []).slice().sort((a, b) => a.min_pax - b.min_pax).map((x) => ({
      min: String(x.min_pax), max: String(x.max_pax), wd: x.weekday_rate ?? "", we: x.weekend_rate ?? "", ph: x.holiday_rate ?? "" }));
    return r.length ? r : [blank(), blank(), blank()];
  });
  const [ams, setAms] = useState<Am[]>(() =>
    (yacht?.yacht_amenities ?? []).slice().sort((a, b) => a.position - b.position).map((a) => ({ name: a.name, qty: a.quantity })));
  const [ads, setAds] = useState<Ad[]>(() =>
    (yacht?.yacht_addons ?? []).slice().sort((a, b) => a.position - b.position).map((a) => ({ name: a.name, unit: a.unit_label, price: a.price ?? "" })));
  const setAd = (i: number, k: keyof Ad, v: string) => setAds((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const setAm = (i: number, k: keyof Am, v: string) => setAms((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const set = (i: number, k: keyof Row, v: string) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const cell = "input px-2 py-1 text-sm";
  return (
    <div className="card mb-4">
      <form action={saveYacht} className="grid gap-3 md:grid-cols-3">
        <input type="hidden" name="supplier_id" value={supplierId} />
        {yacht && <input type="hidden" name="id" value={yacht.id} />}
        <div className="md:col-span-1"><label className="label">Yacht name *</label><input name="name" className="input" required defaultValue={yacht?.name ?? ""} /></div>
        <div><label className="label">Max headcount</label><input name="max_pax" type="number" min={1} className="input" defaultValue={yacht?.max_pax ?? ""} /></div>
        <div><label className="label">Base charter (hours)</label><input name="base_hours" type="number" step="0.5" min={0.5} className="input" defaultValue={yacht?.base_hours ?? ""} /></div>
        <div className="md:col-span-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="pb-1">Guests from</th><th>to</th><th>Weekday (S$)</th><th>Weekend (S$)</th><th>Public holiday (S$)</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="pr-2 pb-1"><input name="min" type="number" min={0} className={cell} value={r.min} onChange={(e) => set(i, "min", e.target.value)} /></td>
                  <td className="pr-2 pb-1"><input name="max" type="number" min={0} className={cell} value={r.max} onChange={(e) => set(i, "max", e.target.value)} /></td>
                  <td className="pr-2 pb-1"><input name="wd" type="number" step="0.01" min={0} className={cell} value={r.wd} onChange={(e) => set(i, "wd", e.target.value)} /></td>
                  <td className="pr-2 pb-1"><input name="we" type="number" step="0.01" min={0} className={cell} value={r.we} onChange={(e) => set(i, "we", e.target.value)} /></td>
                  <td className="pr-2 pb-1"><input name="ph" type="number" step="0.01" min={0} className={cell} value={r.ph} onChange={(e) => set(i, "ph", e.target.value)} /></td>
                  <td className="pb-1"><button type="button" className="text-xs text-slate-400 hover:text-red-600" onClick={() => setRows((p) => p.filter((_, j) => j !== i))}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="mt-1 text-sm text-brand" onClick={() => setRows((p) => [...p, blank()])}>+ Add tier</button>
        </div>
        <div className="md:col-span-3">
          <div className="mb-1 text-sm font-semibold text-slate-700">Amenities &amp; complimentary items</div>
          <p className="mb-2 text-xs text-slate-500">Listed as “Complimentary” on invoices for this yacht.</p>
          {ams.length > 0 && <div className="mb-1 flex gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><span className="flex-1">Item</span><span className="w-28">Quantity</span><span className="w-[52px]" /></div>}
          {ams.map((a, i) => (
            <div key={i} className="mb-1 flex gap-2">
              <input name="amenity_name" className={`${cell} min-w-0 flex-1`} placeholder="Item, e.g. Karaoke KTV" value={a.name} onChange={(e) => setAm(i, "name", e.target.value)} />
              <input name="amenity_qty" className={`${cell} w-28 shrink-0`} placeholder="1 Unit" value={a.qty} onChange={(e) => setAm(i, "qty", e.target.value)} />
              <button type="button" className="text-xs text-slate-400 hover:text-red-600" onClick={() => setAms((p) => p.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="mt-1 text-sm text-brand" onClick={() => setAms((p) => [...p, { name: "", qty: "1 Unit" }])}>+ Add item</button>
        </div>
        <div className="md:col-span-3">
          <div className="mb-1 text-sm font-semibold text-slate-700">Add-ons (paid extras)</div>
          <p className="mb-2 text-xs text-slate-500">e.g. Jet ski, Giant slide, BBQ with chef. Price can be left blank and filled in later.</p>
          {ads.length > 0 && <div className="mb-1 flex gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><span className="flex-1">Item</span><span className="w-28">Quantity</span><span className="w-32">Price (S$)</span><span className="w-[52px]" /></div>}
          {ads.map((a, i) => (
            <div key={i} className="mb-1 flex gap-2">
              <input name="addon_name" className={`${cell} min-w-0 flex-1`} placeholder="Item, e.g. Jet ski" value={a.name} onChange={(e) => setAd(i, "name", e.target.value)} />
              <input name="addon_unit" className={`${cell} w-28 shrink-0`} placeholder="1 Unit" value={a.unit} onChange={(e) => setAd(i, "unit", e.target.value)} />
              <input name="addon_price" type="number" step="0.01" min={0} className={`${cell} w-32 shrink-0`} placeholder="0.00" value={a.price} onChange={(e) => setAd(i, "price", e.target.value)} />
              <button type="button" className="text-xs text-slate-400 hover:text-red-600" onClick={() => setAds((p) => p.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button type="button" className="mt-1 text-sm text-brand" onClick={() => setAds((p) => [...p, { name: "", unit: "1 Unit", price: "" }])}>+ Add add-on</button>
        </div>
        <div className="md:col-span-3 flex justify-end"><button className="btn-primary">Save yacht</button></div>
      </form>
      {yacht && (
        <form action={deleteYacht} className="mt-2 text-right" onSubmit={(e) => { if (!confirm(`Remove ${yacht.name} and its pricing?`)) e.preventDefault(); }}>
          <input type="hidden" name="id" value={yacht.id} /><input type="hidden" name="supplier_id" value={supplierId} />
          <button className="text-xs text-slate-400 hover:text-red-600">Remove yacht</button>
        </form>
      )}
    </div>
  );
}
