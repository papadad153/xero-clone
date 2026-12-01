import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { InvoiceForm } from "@/components/InvoiceForm";
import { loadYachtOptions } from "@/lib/yacht-options";
import { readFlash, type SP } from "@/lib/flash";

export default async function NewInvoice({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const yachts = await loadYachtOptions(supabase);
  return (
    <div className="max-w-4xl">
      <PageHeader title="New invoice" />
      <Flash error={f.error} />
      <InvoiceForm yachts={yachts} />
    </div>
  );
}
