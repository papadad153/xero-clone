"use client";
import { useState } from "react";
import { SG_BANKS } from "@/lib/banks";
import type { Supplier } from "@/lib/types";

export function SupplierForm({ supplier, action }: { supplier?: Supplier; action: (fd: FormData) => void }) {
  const known = SG_BANKS.find((b) => b.bic === supplier?.bank_bic);
  const [bankKey, setBankKey] = useState(supplier ? (known ? known.bic : "other") : "");
  const [bankName, setBankName] = useState(supplier?.bank_name ?? "");
  const [bic, setBic] = useState(supplier?.bank_bic ?? "");

  function pickBank(v: string) {
    setBankKey(v);
    const b = SG_BANKS.find((x) => x.bic === v);
    if (b) { setBankName(b.name); setBic(b.bic); } else { setBankName(""); setBic(""); }
  }

  return (
    <form action={action} className="card grid gap-4 md:grid-cols-2">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      <input type="hidden" name="account_number_original" value={supplier?.account_number ?? ""} />
      <div className="md:col-span-2"><label className="label">Supplier / yacht name *</label><input name="name" className="input" required defaultValue={supplier?.name} /></div>
      <div><label className="label">Alias</label><input name="alias" className="input" defaultValue={supplier?.alias ?? ""} /></div>
      <div><label className="label">Owner / company name</label><input name="company_name" className="input" defaultValue={supplier?.company_name ?? ""} /></div>
      <div><label className="label">Capacity (max pax)</label><input name="capacity" type="number" min={0} className="input" defaultValue={supplier?.capacity ?? ""} /></div>
      <div><label className="label">Berth</label><input name="berth" className="input" defaultValue={supplier?.berth ?? ""} /></div>
      <div><label className="label">Commission %</label><input name="commission_pct" type="number" step="0.01" min={0} max={100} className="input" defaultValue={supplier?.commission_pct ?? ""} /></div>
      <div><label className="label">GST</label><input name="gst" className="input" defaultValue={supplier?.gst ?? ""} /></div>
      <div><label className="label">Pet friendly</label><input name="pet_friendly" className="input" defaultValue={supplier?.pet_friendly ?? ""} /></div>
      <div><label className="label">Availability calendar</label><input name="availability_calendar" className="input" defaultValue={supplier?.availability_calendar ?? ""} /></div>
      <div><label className="label">Google Calendar name</label><input name="calendar_name" className="input" defaultValue={supplier?.calendar_name ?? ""} /></div>
      <div><label className="label">WhatsApp chat (yacht company)</label><input name="wa_chat" className="input" defaultValue={supplier?.wa_chat ?? ""} /></div>
      <div><label className="label">Captain / contact person</label><input name="captain_contact" className="input" defaultValue={supplier?.captain_contact ?? ""} /></div>
      <div><label className="label">Meet-up point</label><input name="meet_up_point" className="input" defaultValue={supplier?.meet_up_point ?? ""} /></div>
      <div className="md:col-span-2"><label className="label">Address</label><input name="address" className="input" defaultValue={supplier?.address ?? ""} /></div>
      <div><label className="label">UEN</label><input name="uen" className="input" defaultValue={supplier?.uen ?? ""} /></div>
      <div><label className="label">Email (payment advice)</label><input name="email" type="email" className="input" defaultValue={supplier?.email ?? ""} /></div>
      <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={supplier?.phone ?? ""} /></div>
      <div>
        <label className="label">Payment method *</label>
        <select name="payment_method" className="input" defaultValue={supplier?.payment_method ?? "GIRO"}>
          <option value="GIRO">GIRO (1–3 business days, lower fee)</option>
          <option value="FAST">FAST (immediate)</option>
        </select>
      </div>

      <div className="md:col-span-2 mt-2 border-t pt-4 text-sm font-semibold text-slate-700">Bank details — optional for now, but required before this supplier can be paid</div>
      <div>
        <label className="label">Bank</label>
        <select className="input" value={bankKey} onChange={(e) => pickBank(e.target.value)}>
          <option value="">— not yet —</option>
          {SG_BANKS.map((b) => <option key={b.bic} value={b.bic}>{b.name}</option>)}
          <option value="other">Other (enter BIC)</option>
        </select>
      </div>
      <div><label className="label">Bank SWIFT / BIC</label>
        <input name="bank_bic" className="input font-mono uppercase" value={bic} readOnly={bankKey !== "other"}
          onChange={(e) => setBic(e.target.value.toUpperCase())} pattern="[A-Za-z]{6}[A-Za-z0-9]{2}([A-Za-z0-9]{3})?" title="8 or 11 characters" /></div>
      <input type="hidden" name="bank_name" value={bankName} />
      {bankKey === "other" && (
        <div className="md:col-span-2"><label className="label">Bank name *</label><input className="input" required value={bankName} onChange={(e) => setBankName(e.target.value)} /></div>
      )}
      <div><label className="label">Account number (digits only)</label>
        <input name="account_number" className="input font-mono" inputMode="numeric" pattern="[0-9\s-]{3,40}" defaultValue={supplier?.account_number ?? ""} /></div>
      <div><label className="label">Confirm account number{supplier?.account_number ? " (only if you change it)" : ""}</label>
        <input name="account_number_confirm" className="input font-mono" inputMode="numeric" autoComplete="off" onPaste={(e) => e.preventDefault()} /></div>
      <div className="md:col-span-2"><label className="label">Account holder name (as registered with bank)</label>
        <input name="account_name" className="input" maxLength={140} defaultValue={supplier?.account_name ?? ""} /></div>

      <div className="md:col-span-2 mt-2 border-t pt-4 text-sm font-semibold text-slate-700">PayNow (optional)</div>
      <div>
        <label className="label">PayNow type</label>
        <select name="paynow_type" className="input" defaultValue={supplier?.paynow_type ?? "UEN"}>
          <option value="UEN">Company UEN</option>
          <option value="MOBILE">Mobile number</option>
        </select>
      </div>
      <div><label className="label">PayNow UEN / mobile (8 digits, no +65)</label>
        <input name="paynow_value" className="input font-mono" defaultValue={supplier?.paynow_value ?? ""} /></div>

      <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" className="input" rows={2} defaultValue={supplier?.notes ?? ""} /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={supplier?.is_active ?? true} /> Active</label>
      <div className="md:col-span-2 flex justify-end"><button className="btn-primary">Save supplier</button></div>
    </form>
  );
}
