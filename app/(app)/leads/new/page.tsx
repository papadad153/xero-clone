import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { LeadForm } from "@/components/LeadForm";
import { readFlash, type SP } from "@/lib/flash";
import { isoToSgInput } from "@/lib/tasks";
import type { Member } from "@/lib/types";
import { createLead } from "../actions";

export default async function NewLead({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase, user } = await getSessionProfile();
  const { data } = await supabase.from("profiles").select("id,email,full_name").neq("role", "pending").order("full_name");
  return (
    <div className="max-w-3xl">
      <PageHeader title="New lead" sub="Creates the lead and all procedure steps (2–12) as tasks on the board." />
      <Flash error={f.error} />
      <LeadForm members={(data ?? []) as Member[]} action={createLead} nowSg={isoToSgInput(new Date().toISOString())} currentUserId={user.id} />
    </div>
  );
}
