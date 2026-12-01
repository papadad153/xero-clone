import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { Empty, Flash, LinkButton, PageHeader } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { Supplier } from "@/lib/types";

export default async function SuppliersPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("suppliers").select("*").order("name");
  const suppliers = (data ?? []) as Supplier[];
  return (
    <>
      <PageHeader title="Suppliers" sub={`${suppliers.length} suppliers`} action={<LinkButton href="/suppliers/new">+ New supplier</LinkButton>} />
      <Flash error={f.error} ok={f.ok} />
      {suppliers.length === 0 ? <Empty>No suppliers yet. Add one to start recording bills.</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Name</th><th>Bank</th><th>Account no.</th><th>Method</th><th>Email</th><th>Status</th></tr></thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td><Link className="font-medium text-brand" href={`/suppliers/${s.id}`}>{s.name}</Link></td>
                  <td>{s.bank_name}<div className="font-mono text-xs text-slate-400">{s.bank_bic}</div></td>
                  <td className="font-mono">{s.account_number}</td>
                  <td>{s.payment_method}</td>
                  <td>{s.email ?? "—"}</td>
                  <td>{s.is_active ? "Active" : <span className="text-slate-400">Inactive</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
