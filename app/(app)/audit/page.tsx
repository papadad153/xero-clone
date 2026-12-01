import { getSessionProfile } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";

type Row = { id: number; table_name: string; record_id: string; action: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; changed_by: string | null; changed_at: string };
const SKIP = new Set(["updated_at", "created_at"]);

function diff(r: Row): string {
  if (r.action === "INSERT") {
    const d = r.new_data ?? {};
    return String(d.bill_number ?? d.name ?? d.batch_number ?? d.payment_reference ?? "");
  }
  if (r.action === "DELETE") return "deleted";
  const o = r.old_data ?? {}, n = r.new_data ?? {};
  return Object.keys(n).filter((k) => !SKIP.has(k) && JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    .map((k) => `${k}: ${JSON.stringify(o[k])} → ${JSON.stringify(n[k])}`).join("; ");
}

export default async function AuditPage() {
  const { supabase } = await getSessionProfile();
  const [{ data }, { data: people }] = await Promise.all([
    supabase.from("audit_log").select("*").order("changed_at", { ascending: false }).limit(300),
    supabase.from("profiles").select("id,email,full_name"),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]));
  return (
    <>
      <PageHeader title="Audit log" sub="Every change to suppliers, bills, batches, payments and settings (latest 300)" />
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>Table</th><th>Action</th><th>Change</th></tr></thead>
          <tbody>
            {((data ?? []) as Row[]).map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDateTime(r.changed_at)}</td>
                <td>{r.changed_by ? who.get(r.changed_by) ?? "—" : "system"}</td>
                <td>{r.table_name}</td><td>{r.action}</td>
                <td className="max-w-xl break-words font-mono text-xs">{diff(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
