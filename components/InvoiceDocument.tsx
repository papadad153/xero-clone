import { TERMS } from "@/lib/terms";
import { fmtInvDate, fmtTime, weekday } from "@/lib/invoice";
import { money } from "@/lib/format";
import type { Invoice, InvoiceCompany } from "@/lib/types";

export function InvoiceDocument({ inv, co }: { inv: Invoice; co: InvoiceCompany }) {
  const lines = (inv.invoice_lines ?? []).slice().sort((a, b) => a.position - b.position);
  const disc = Number(inv.discount) > 0;
  const blue = "text-[#0b57a4]";
  return (
    <div className="mx-auto max-w-[820px] bg-white text-[11px] leading-snug text-slate-800 shadow-sm print:max-w-none print:shadow-none">
      <section className="p-8 print:p-0">
        <div className="text-center">
          <div className={`text-base font-bold uppercase ${blue}`}>{co.company_name}</div>
          {co.uen && <div>Company Registration Number / UEN Number: {co.uen}</div>}
          {co.address && <div>Address: {co.address}</div>}
        </div>
        <div className="mt-6 text-2xl font-light text-slate-500">INVOICE</div>
        <div className="mt-4 grid grid-cols-[150px_1fr] gap-6">
          <aside className="space-y-4 text-slate-500">
            <div className="uppercase text-[#2a6db5]">{co.company_name}</div>
            <div>Business Contact Number: {co.business_contact}</div>
            <div>Invoice Number<br />{inv.invoice_no}</div>
            <div>Terms: Funds Transfer / Cheque</div>
            <div>Payment: Upon Receipt</div>
            <div>Follow us on Instagram:<br /><span className="text-[#2a6db5]">{co.instagram}</span><br /><span className="text-[#2a6db5] underline">{co.website}</span></div>
          </aside>
          <div>
            <div className="space-y-0.5">
              <div className="font-bold">Company Name: {inv.client_company}</div>
              {inv.client_address && <div className="font-bold">Company Address: {inv.client_address}</div>}
              {inv.client_contact && <div className="font-bold">Contact Person: {inv.client_contact}</div>}
              {inv.client_mobile && <div>Mobile Number: {inv.client_mobile}</div>}
              {inv.client_email && <div>Email: {inv.client_email}</div>}
              {inv.client_ref && <div>Reference: {inv.client_ref}</div>}
              <div>Date of Invoice: {fmtInvDate(inv.invoice_date)}</div>
            </div>
            <div className="mt-3 space-y-0.5">
              <div>Yacht: <b>{inv.yacht_name}</b></div>
              {inv.charter_date && <div>Yacht Charter Date: {fmtInvDate(inv.charter_date)}, {weekday(inv.charter_date)}</div>}
              {inv.start_time && inv.end_time && <div>Yacht Charter Time: {fmtTime(inv.start_time)} - {fmtTime(inv.end_time)}{inv.hours ? ` (${Number(inv.hours)} Hours)` : ""}</div>}
              {inv.guests && <div>Number of Guests: {inv.guests}</div>}
            </div>
            <table className="mt-3 w-full border-collapse">
              <thead><tr className="bg-[#0b3f8c] text-white">
                <th className="px-2 py-1 text-center">Description</th><th className="w-24 px-2 py-1 text-center">Quantity</th>
                <th className="w-24 px-2 py-1 text-center">Unit Price</th><th className="w-24 px-2 py-1 text-center">Cost</th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-b border-dotted border-slate-300 align-top">
                    <td className="whitespace-pre-line px-2 py-0.5">{l.description}</td>
                    <td className="px-2 py-0.5 text-center">{l.quantity}</td>
                    <td className="px-2 py-0.5 text-center">{l.line_type === "priced" ? money(l.amount) : l.line_type === "complimentary" ? "Complimentary" : ""}</td>
                    <td className="px-2 py-0.5 text-center">{l.line_type === "priced" ? money(l.amount) : l.line_type === "complimentary" ? "Complimentary" : ""}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-700 font-bold"><td className="px-2 py-0.5" colSpan={3}>Sub-Total</td><td className="px-2 py-0.5 text-center">{money(inv.subtotal)}</td></tr>
                <tr className="border-b border-dotted border-slate-300"><td className="px-2 py-0.5" colSpan={3}>Service Charge ({Number(inv.service_pct)}%)</td><td className="px-2 py-0.5 text-center">{money(inv.service_amount)}</td></tr>
                {disc && <>
                  <tr className="border-b border-dotted border-slate-300"><td className="px-2 py-0.5" colSpan={3}>Price before Exclusive Yacht Luxe Discount</td><td className="px-2 py-0.5 text-center">{money(Number(inv.subtotal) + Number(inv.service_amount))}</td></tr>
                  <tr className="border-b border-dotted border-slate-300"><td className="px-2 py-0.5" colSpan={3}>Exclusive Yacht Luxe Discount</td><td className="px-2 py-0.5 text-center">{money(inv.discount)}</td></tr>
                </>}
                <tr className="bg-slate-600 font-bold text-white"><td className="px-2 py-0.5" colSpan={3}>Total Due</td><td className="px-2 py-0.5 text-center">{money(inv.total)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-6">
          <div>
            <div className="font-bold uppercase">{co.bank_label}</div>
            <div>Account Name: {co.receiving_account_name}</div>
            <div>Account Number: {co.receiving_account_number}</div>
            <div className="mt-4 font-bold">Yours sincerely,</div>
            <div className={`font-bold uppercase ${blue}`}>Yacht Luxe</div>
          </div>
          <div>
            <div className="font-bold">{co.company_name.replace("Private Limited", "Pte. Ltd.")} PayNow ID:<br />{co.paynow_id}</div>
            <div className="mt-4 text-slate-500">Terms &amp; Conditions:
              <div>1. All bookings are subjected to availability and accepted on a first-come-first serve basis upon receipt of funds.</div>
              <div>2. Yacht confirmation will be made upon receiving the full amount of the yacht charter.</div>
            </div>
          </div>
        </div>
      </section>

      <section className="break-before-page p-8 print:p-0">
        <div className="bg-[#1b2f5e] py-2 text-center text-sm font-bold uppercase text-white">{co.company_name}</div>
        <div className="bg-[#1b2f5e] pb-1 text-center italic text-amber-400">Charter Terms &amp; Conditions</div>
        {TERMS.map((c) => (
          <div key={c.title} className="mt-2 break-inside-avoid-page">
            <div className="bg-[#2a5ea8] px-2 py-0.5 font-bold text-white">{c.title}</div>
            {c.items.map((t, i) => (
              <div key={i} className="grid grid-cols-[40px_1fr] border-b border-slate-200 bg-slate-50 even:bg-white">
                <div className="px-1 py-0.5 text-center font-bold text-[#2a5ea8]">{i + 1}</div>
                <div className="px-2 py-0.5">{t}</div>
              </div>
            ))}
          </div>
        ))}
        <div className="mt-3 text-center italic text-slate-500">© {co.company_name} — All Rights Reserved</div>
      </section>
    </div>
  );
}
