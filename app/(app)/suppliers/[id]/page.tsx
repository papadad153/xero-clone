import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { SupplierForm } from "@/components/SupplierForm";
import { readFlash, type SP } from "@/lib/flash";
import type { Supplier } from "@/lib/types";
import { saveSupplier } from "../actions";

export default async function EditSupplier({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("suppliers").select("*").eq("id", id).single();
  if (!data) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title={`Edit: ${data.name}`} sub="Changes apply to new payment batches only. Downloaded batches keep the bank details they were created with." />
      <Flash error={f.error} />
      <SupplierForm supplier={data as Supplier} action={saveSupplier} />
    </div>
  );
}
