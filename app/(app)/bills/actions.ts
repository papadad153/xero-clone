"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

const AMOUNT = /^\d+(\.\d{1,2})?$/;

export async function saveBill(fd: FormData) {
  const supabase = await createClient();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const id = s("id");
  const path = id ? `/bills/${id}` : "/bills/new";
  const subtotal = s("subtotal").replace(/,/g, "");
  const gst = (s("gst_amount") || "0").replace(/,/g, "");
  if (!AMOUNT.test(subtotal) || !AMOUNT.test(gst)) back(path, "error", "Amounts must be numbers with up to 2 decimals.");

  const data: Record<string, unknown> = {
    supplier_id: s("supplier_id"),
    bill_number: s("bill_number"),
    reference: s("reference") || null,
    bill_date: s("bill_date"),
    due_date: s("due_date"),
    subtotal,
    gst_amount: gst,
    notes: s("notes") || null,
  };
  const intent = s("intent"); // "draft" | "submit" | "approve"
  if (!id || intent) data.status = intent === "draft" ? "draft" : intent === "approve" ? "approved" : "awaiting_approval";

  const { error } = id
    ? await supabase.from("bills").update(data).eq("id", id)
    : await supabase.from("bills").insert(data);
  if (error) back(path, "error", dbError(error));
  revalidatePath("/bills");
  back("/bills", "ok", `Bill ${data.bill_number} saved.`);
}

export async function setBillStatus(fd: FormData) {
  const supabase = await createClient();
  const ids = fd.getAll("id").map(String).filter(Boolean);
  const status = String(fd.get("status"));
  const returnTo = String(fd.get("return_to") || "/bills");
  if (!ids.length) back(returnTo, "error", "Nothing selected.");
  if (!["approved", "awaiting_approval", "void", "draft"].includes(status)) back(returnTo, "error", "Invalid status.");
  const { error } = await supabase.from("bills").update({ status }).in("id", ids);
  if (error) back(returnTo, "error", dbError(error));
  revalidatePath("/bills");
  back(returnTo, "ok", `${ids.length} bill(s) updated.`);
}
