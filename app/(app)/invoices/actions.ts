"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

const MONEY = /^\d+(\.\d{1,2})?$/;

export async function saveInvoice(fd: FormData) {
  const supabase = await createClient();
  const id = String(fd.get("id") ?? "") || null;
  const path = id ? `/invoices/${id}/edit` : "/invoices/new";
  let p: Record<string, unknown> & { lines?: { line_type: string; description: string; quantity: string; amount: string }[] };
  try { p = JSON.parse(String(fd.get("payload"))); } catch { back(path, "error", "Could not read the form. Please try again."); }
  if (!String(p.client_company ?? "").trim()) back(path, "error", "Client company name is required.");
  if (!String(p.yacht_name ?? "").trim()) back(path, "error", "Yacht is required.");
  const lines = (p.lines ?? []).filter((l) => String(l.description ?? "").trim());
  if (lines.length === 0) back(path, "error", "Add at least one line.");
  for (const l of lines) {
    if (l.line_type === "priced" && !MONEY.test(String(l.amount ?? "").trim())) back(path, "error", `Enter a valid amount for “${l.description.split("\n")[0]}”.`);
  }
  for (const k of ["discount", "service_pct"]) {
    const v = String(p[k] ?? "").trim();
    if (v && !MONEY.test(v)) back(path, "error", `Invalid ${k.replace("_", " ")}.`);
  }
  const { data, error } = await supabase.rpc("save_invoice", { p_id: id, p: { ...p, lines } });
  if (error) back(path, "error", dbError(error));
  revalidatePath("/invoices");
  redirect(`/invoices/${data}?ok=${encodeURIComponent("Invoice saved.")}`);
}

export async function setInvoiceStatus(fd: FormData) {
  const supabase = await createClient();
  const id = String(fd.get("id"));
  const status = String(fd.get("status"));
  if (!["draft", "sent", "paid", "void"].includes(status)) back(`/invoices/${id}`, "error", "Invalid status.");
  const { error } = await supabase.from("invoices").update({ status }).eq("id", id);
  if (error) back(`/invoices/${id}`, "error", dbError(error));
  revalidatePath("/invoices");
  back(`/invoices/${id}`, "ok", `Marked as ${status}.`);
}
