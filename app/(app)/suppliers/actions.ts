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
    bank_name: s("bank_name"),
    bank_bic: s("bank_bic").toUpperCase().replace(/\s/g, ""),
    account_number: s("account_number").replace(/[\s-]/g, ""),
    account_name: s("account_name"),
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
  if (confirm !== data.account_number) back(path, "error", "Account numbers do not match. Please re-enter.");

  const { error } = id
    ? await supabase.from("suppliers").update(data).eq("id", id)
    : await supabase.from("suppliers").insert(data);
  if (error) back(path, "error", dbError(error));
  revalidatePath("/suppliers");
  back("/suppliers", "ok", `Supplier "${data.name}" saved.`);
}
