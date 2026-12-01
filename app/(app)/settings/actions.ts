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

export async function saveInvoiceSettings(fd: FormData) {
  const supabase = await createClient();
  const s = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const { data, error } = await supabase.from("company_settings").update({
    uen: s("uen"), address: s("address"), business_contact: s("business_contact"), bank_label: s("bank_label"),
    receiving_account_name: s("receiving_account_name"), receiving_account_number: s("receiving_account_number"),
    paynow_id: s("paynow_id"), instagram: s("instagram"), website: s("website"),
  }).eq("id", 1).select("id");
  if (error) back("/settings", "error", dbError(error));
  if (!data?.length) back("/settings", "error", "Only admins can change settings.");
  revalidatePath("/", "layout");
  back("/settings", "ok", "Invoice details saved.");
}

export async function setInvoiceCounter(fd: FormData) {
  const supabase = await createClient();
  const year = Number(fd.get("year")), last = String(fd.get("last") ?? "").trim();
  if (!/^\d+$/.test(last) || !Number.isInteger(year)) back("/settings", "error", "Enter the last invoice number used, as a whole number.");
  const { error } = await supabase.rpc("set_invoice_counter", { p_year: year, p_last: Number(last) });
  if (error) back("/settings", "error", dbError(error));
  back("/settings", "ok", `Next invoice will be ${year} - ${Number(last) + 1}.`);
}
