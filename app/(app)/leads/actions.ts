"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";
import { sgInputToIso } from "@/lib/tasks";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function createLead(fd: FormData) {
  const supabase = await createClient();
  const pax = s(fd, "pax");
  const { data, error } = await supabase.rpc("create_lead", {
    p_client_name: s(fd, "client_name"),
    p_client_phone: s(fd, "client_phone"),
    p_client_email: s(fd, "client_email"),
    p_source: s(fd, "source") || "whatsapp",
    p_lead_received_at: sgInputToIso(s(fd, "lead_received_at")) ?? new Date().toISOString(),
    p_charter_date: s(fd, "charter_date") || null,
    p_yacht: s(fd, "yacht"),
    p_pax: pax ? Number(pax) : null,
    p_sales_rep_id: s(fd, "sales_rep_id") || null,
    p_coo_owner_id: s(fd, "coo_owner_id") || null,
    p_notes: s(fd, "notes"),
  });
  if (error) back("/leads/new", "error", dbError(error));
  revalidatePath("/tasks");
  revalidatePath("/leads");
  redirect(`/leads/${data}?ok=${encodeURIComponent("Lead created. Procedure tasks are on the board — first one is due in 5 minutes.")}`);
}

export async function updateDeal(fd: FormData) {
  const supabase = await createClient();
  const id = s(fd, "id");
  const pax = s(fd, "pax");
  const { error } = await supabase.from("deals").update({
    client_name: s(fd, "client_name"),
    client_phone: s(fd, "client_phone") || null,
    client_email: s(fd, "client_email") || null,
    charter_date: s(fd, "charter_date") || null,
    yacht: s(fd, "yacht") || null,
    pax: pax ? Number(pax) : null,
    sales_rep_id: s(fd, "sales_rep_id") || null,
    coo_owner_id: s(fd, "coo_owner_id") || null,
    stage: s(fd, "stage"),
    notes: s(fd, "notes") || null,
  }).eq("id", id);
  if (error) back(`/leads/${id}`, "error", dbError(error));
  revalidatePath("/tasks");
  back(`/leads/${id}`, "ok", "Lead updated.");
}

export async function setStep(fd: FormData) {
  const supabase = await createClient();
  const dealId = s(fd, "deal_id");
  const status = s(fd, "status");
  if (!["todo", "doing", "done"].includes(status)) back(`/leads/${dealId}`, "error", "Invalid status.");
  const { error } = await supabase.from("tasks").update({ status }).eq("id", s(fd, "task_id"));
  if (error) back(`/leads/${dealId}`, "error", dbError(error));
  revalidatePath("/tasks");
  revalidatePath(`/leads/${dealId}`);
  redirect(`/leads/${dealId}`);
}
