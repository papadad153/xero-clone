"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

function parse(fd: FormData) {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  return {
    name: s("name"),
    uen: s("uen") || null,
    email: s("email") || null,
    phone: s("phone") || null,
    bank_name: s("bank_name") || null,
    bank_bic: s("bank_bic").toUpperCase().replace(/\s/g, "") || null,
    account_number: s("account_number").replace(/[\s-]/g, "") || null,
    account_name: s("account_name") || null,
    paynow_type: s("paynow_value") ? (s("paynow_type") === "MOBILE" ? "MOBILE" : "UEN") : null,
    paynow_value: s("paynow_value").toUpperCase().replace(/[\s+-]/g, "").replace(/^65(?=[89]\d{7}$)/, "") || null,
    alias: s("alias") || null,
    capacity: /^\d+$/.test(s("capacity")) ? Number(s("capacity")) : null,
    company_name: s("company_name") || null,
    berth: s("berth") || null,
    commission_pct: s("commission_pct") !== "" && !isNaN(Number(s("commission_pct"))) ? Number(s("commission_pct")) : null,
    gst: s("gst") || null,
    pet_friendly: s("pet_friendly") || null,
    availability_calendar: s("availability_calendar") || null,
    calendar_name: s("calendar_name") || null,
    wa_chat: s("wa_chat") || null,
    meet_up_point: s("meet_up_point") || null,
    captain_contact: s("captain_contact") || null,
    address: s("address") || null,
    payment_method: s("payment_method") === "FAST" ? "FAST" : "GIRO",
    is_active: fd.get("is_active") === "on",
    notes: s("notes") || null,
  };
}

export async function saveSupplier(fd: FormData) {
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "");
  const data = parse(fd);
  const confirm = String(fd.get("account_number_confirm") ?? "").replace(/[\s-]/g, "");
  const path = id ? `/suppliers/${id}` : "/suppliers/new";
  const bank = [data.bank_name, data.bank_bic, data.account_number, data.account_name];
  if (bank.some(Boolean) && !bank.every(Boolean)) back(path, "error", "Bank details are incomplete. Fill in all four bank fields, or leave them all blank for now.");
  const original = String(fd.get("account_number_original") ?? "").replace(/[\s-]/g, "");
  if (data.account_number && data.account_number !== original && confirm !== data.account_number) back(path, "error", "Account numbers do not match. Please re-enter.");

  const { error } = id
    ? await supabase.from("suppliers").update(data).eq("id", id)
    : await supabase.from("suppliers").insert(data);
  if (error) back(path, "error", dbError(error));
  revalidatePath("/suppliers");
  back("/suppliers", "ok", `Supplier "${data.name}" saved.`);
}
