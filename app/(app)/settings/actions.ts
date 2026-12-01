"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

export async function saveSettings(fd: FormData) {
  const supabase = await createClient();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const acct = s("originating_account_number").replace(/[\s-]/g, "");
  if (acct !== s("originating_account_number_confirm").replace(/[\s-]/g, "")) back("/settings", "error", "UOB account numbers do not match.");
  const { data, error } = await supabase.from("company_settings").update({
    company_name: s("company_name"),
    uob_company_id: s("uob_company_id") || null,
    originating_account_number: acct || null,
    originating_account_name: s("originating_account_name") || null,
    default_payment_method: s("default_payment_method") === "FAST" ? "FAST" : "GIRO",
  }).eq("id", 1).select("id");
  if (error) back("/settings", "error", dbError(error));
  if (!data?.length) back("/settings", "error", "Only admins can change settings.");
  revalidatePath("/", "layout");
  back("/settings", "ok", "Settings saved.");
}

export async function setRole(fd: FormData) {
  const supabase = await createClient();
  const role = String(fd.get("role"));
  if (!["pending", "staff", "approver", "admin"].includes(role)) back("/settings", "error", "Invalid role.");
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", String(fd.get("id"))).select("id");
  if (error) back("/settings", "error", dbError(error));
  if (!data?.length) back("/settings", "error", "Only admins can change roles.");
  back("/settings", "ok", "Team member updated.");
}
