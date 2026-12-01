import { Flash, PageHeader } from "@/components/ui";
import { SupplierForm } from "@/components/SupplierForm";
import { readFlash, type SP } from "@/lib/flash";
import { saveSupplier } from "../actions";

export default async function NewSupplier({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  return (
    <div className="max-w-3xl">
      <PageHeader title="New supplier" />
      <Flash error={f.error} />
      <SupplierForm action={saveSupplier} />
    </div>
  );
}
