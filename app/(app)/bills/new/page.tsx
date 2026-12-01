import { canApprove, getSessionProfile } from "@/lib/auth";
import { BillForm } from "@/components/BillForm";
import { Flash, LinkButton, PageHeader } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import { sgToday } from "@/lib/format";
import { saveBill } from "../actions";

export default async function NewBill({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase, profile } = await getSessionProfile();
  const { data: suppliers } = await supabase.from("suppliers").select("id,name").eq("is_active", true).order("name");
  return (
    <div className="max-w-3xl">
      <PageHeader title="New bill" sub="Enter exactly as shown on the supplier's invoice." />
      <Flash error={f.error} />
      {!suppliers?.length ? (
        <div className="card text-sm">Add a supplier first. <LinkButton href="/suppliers/new" variant="secondary">New supplier</LinkButton></div>
      ) : (
        <BillForm suppliers={suppliers} action={saveBill} canApprove={canApprove(profile)} today={sgToday()} />
      )}
    </div>
  );
}
