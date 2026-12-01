import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import { Empty, Flash, PageHeader, StatusBadge } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { Batch } from "@/lib/types";

export default async function BatchesPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("payment_batches").select("*").order("created_at", { ascending: false }).limit(200);
  const batches = (data ?? []) as Batch[];
  return (
    <>
      <PageHeader title="Payment batches" sub="Each batch = one UOB bulk upload file" />
      <Flash error={f.error} ok={f.ok} />
      {batches.length === 0 ? <Empty>No batches yet. Go to <Link className="text-brand" href="/pay">Pay suppliers</Link>.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Batch</th><th>Created</th><th>Value date</th><th className="num">Payments</th><th className="num">Total</th><th>Status</th></tr></thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td><Link className="font-medium text-brand" href={`/batches/${b.id}`}>{b.batch_number}</Link></td>
                  <td>{fmtDateTime(b.created_at)}</td><td>{fmtDate(b.value_date)}</td>
                  <td className="num">{b.payment_count}</td><td className="num">{money(b.total_amount)}</td>
                  <td><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
