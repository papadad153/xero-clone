import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { SupplierForm } from "@/components/SupplierForm";
import { readFlash, type SP } from "@/lib/flash";
import { YachtEditor } from "@/components/YachtEditor";
import type { Supplier, Yacht } from "@/lib/types";
import { saveSupplier } from "../actions";

export default async function EditSupplier({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("suppliers").select("*").eq("id", id).single();
  if (!data) notFound();
  const { data: ys } = await supabase.from("yachts").select("*, yacht_rates(*), yacht_amenities(*), yacht_addons(*)").eq("supplier_id", id).order("created_at");
  const yachts = (ys ?? []) as Yacht[];
  return (
    <div className="max-w-4xl">
      <PageHeader title={`Edit: ${data.name}`} sub="Changes apply to new payment batches only. Downloaded batches keep the bank details they were created with." />
      <Flash error={f.error} />
      <SupplierForm supplier={data as Supplier} action={saveSupplier} />
      <h2 className="mb-1 mt-8 text-lg font-semibold">Yachts &amp; pricing</h2>
      <p className="mb-3 text-sm text-slate-500">Add each yacht this supplier owns, with the price for each guest-count tier.</p>
      {yachts.map((y) => <YachtEditor key={y.id} supplierId={id} yacht={y} />)}
      <details className="card" open={yachts.length === 0}>
        <summary className="cursor-pointer text-sm font-medium text-brand">+ Add yacht</summary>
        <div className="mt-3"><YachtEditor supplierId={id} /></div>
      </details>
    </div>
  );
}
