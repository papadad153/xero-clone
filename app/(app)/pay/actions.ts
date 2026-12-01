"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";

export async function createBatch(billIds: string[], valueDate: string): Promise<{ batchId?: string; error?: string }> {
  if (!billIds.length) return { error: "Select at least one bill." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valueDate)) return { error: "Choose a valid value date." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_payment_batch", { p_bill_ids: billIds, p_value_date: valueDate });
  if (error) return { error: dbError(error) };
  revalidatePath("/pay");
  revalidatePath("/batches");
  return { batchId: data as string };
}
