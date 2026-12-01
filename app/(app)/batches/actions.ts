"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import { back } from "@/lib/flash";

async function rpc(path: string, fn: string, args: Record<string, unknown>, ok: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) back(path, "error", dbError(error));
  revalidatePath(path);
  revalidatePath("/bills");
  revalidatePath("/pay");
  back(path, "ok", ok);
}

export async function markBatchPaid(fd: FormData) {
  const id = String(fd.get("id"));
  await rpc(`/batches/${id}`, "mark_batch_paid", { p_batch_id: id }, "Batch marked as paid. All bills in it are now Paid.");
}

export async function cancelBatch(fd: FormData) {
  const id = String(fd.get("id"));
  await rpc(`/batches/${id}`, "cancel_payment_batch", { p_batch_id: id }, "Batch cancelled. Bills are back in 'Pay suppliers'. Make sure it was NOT submitted in UOB.");
}

export async function markPaymentFailed(fd: FormData) {
  const batchId = String(fd.get("batch_id"));
  const reason = String(fd.get("reason") ?? "").trim() || "Rejected by bank";
  await rpc(`/batches/${batchId}`, "mark_payment_failed", { p_payment_id: String(fd.get("payment_id")), p_reason: reason },
    "Payment marked as failed. The bill is back in 'Pay suppliers'.");
}
