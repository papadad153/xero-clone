import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { InvoiceForm } from "@/components/InvoiceForm";
import { loadYachtOptions } from "@/lib/yacht-options";
import { readFlash, type SP } from "@/lib/flash";
import type { Invoice } from "@/lib/types";

export default async function EditInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("invoices").select("*, invoice_lines(*)").eq("id", id).single();
  if (!data) notFound();
  const inv = data as Invoice;
  if (inv.status === "paid" || inv.status === "void") redirect(`/invoices/${id}`);
  const yachts = await loadYachtOptions(supabase);
  return (
    <div className="max-w-4xl">
      <PageHeader title={`Edit invoice ${inv.invoice_no}`} />
      <Flash error={f.error} />
      <InvoiceForm yachts={yachts} invoice={inv} />
    </div>
  );
}
