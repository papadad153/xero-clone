import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildUobWorkbook, uobFileName, validateForUob } from "@/lib/uob-format";
import type { Batch, CompanySettings, Payment } from "@/lib/types";

export const dynamic = "force-dynamic";

const fail = (status: number, msg: string) =>
  new NextResponse(`<p style="font-family:sans-serif;padding:2rem;color:#b91c1c">${msg.replace(/</g, "&lt;")}</p><p style="font-family:sans-serif;padding:0 2rem"><a href="javascript:history.back()">Go back</a></p>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } });

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Please sign in.");

  let { data: batch } = await supabase.from("payment_batches").select("*").eq("id", id).single();
  if (!batch) return fail(404, "Batch not found or no access.");
  if (batch.status === "cancelled") return fail(400, "This batch was cancelled — do not upload it.");

  const fileName = uobFileName(batch as Batch);

  // First download locks the batch (draft → exported). Re-downloads give the identical file.
  if (batch.status === "draft") {
    const { error } = await supabase.rpc("export_payment_batch", { p_batch_id: id, p_file_name: fileName });
    if (error) return fail(400, error.message);
    ({ data: batch } = await supabase.from("payment_batches").select("*").eq("id", id).single());
    if (!batch) return fail(500, "Batch disappeared after export.");
  }

  const [{ data: payments }, { data: settings }] = await Promise.all([
    supabase.from("payments").select("*").eq("batch_id", id).neq("status", "cancelled").order("created_at").order("id"),
    supabase.from("company_settings").select("*").single(),
  ]);
  const ctx = { batch: batch as Batch, settings: settings as CompanySettings };
  const rows = (payments ?? []) as Payment[];

  const errors = validateForUob(rows, ctx);
  if (errors.length) return fail(422, "File NOT generated — please fix:\n" + errors.join("; "));

  const buf = await buildUobWorkbook(rows, ctx);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "no-store",
    },
  });
}
