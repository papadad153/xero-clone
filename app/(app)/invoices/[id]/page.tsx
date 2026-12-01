import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Flash } from "@/components/ui";
import { InvoiceDocument } from "@/components/InvoiceDocument";
import { PrintButton } from "@/components/PrintButton";
import { readFlash, type SP } from "@/lib/flash";
import type { Invoice, InvoiceCompany } from "@/lib/types";
import { setInvoiceStatus } from "../actions";

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const [{ data }, { data: co }] = await Promise.all([
    supabase.from("invoices").select("*, invoice_lines(*)").eq("id", id).single(),
    supabase.from("company_settings").select("*").single(),
  ]);
  if (!data) notFound();
  const inv = data as Invoice;
  const locked = inv.status === "paid" || inv.status === "void";
  const btn = (status: string, label: string, cls = "btn-secondary") => (
    <form action={setInvoiceStatus}><input type="hidden" name="id" value={inv.id} /><input type="hidden" name="status" value={status} /><button className={cls}>{label}</button></form>
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/invoices" className="text-sm text-brand">← Invoices</Link>
          <h1 className="text-xl font-semibold">{inv.invoice_no}</h1>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize">{inv.status}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!locked && <Link href={`/invoices/${inv.id}/edit`} className="btn-secondary">Edit</Link>}
          {inv.status === "draft" && btn("sent", "Mark as sent")}
          {(inv.status === "draft" || inv.status === "sent") && btn("paid", "Mark as paid")}
          {!locked && btn("void", "Void", "btn-danger")}
          <PrintButton />
        </div>
      </div>
      <div className="print:hidden"><Flash error={f.error} ok={f.ok} /></div>
      <InvoiceDocument inv={inv} co={co as InvoiceCompany} />
    </>
  );
}
