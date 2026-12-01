import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { Empty, Flash, LinkButton, PageHeader } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import type { Supplier } from "@/lib/types";

export default async function SuppliersPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const q = String((await searchParams).q ?? "").trim().toLowerCase();
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("suppliers").select("*").order("name");
  const all = (data ?? []) as Supplier[];
  const suppliers = q ? all.filter((s) => [s.name, s.alias, s.company_name, s.berth, s.captain_contact].some((v) => v?.toLowerCase().includes(q))) : all;
  const missing = all.filter((s) => !s.bank_complete).length;
  return (
    <>
      <PageHeader title="Suppliers" sub={`${all.length} suppliers${missing ? ` · ${missing} still need bank details` : ""}`} action={<LinkButton href="/suppliers/new">+ New supplier</LinkButton>} />
      <Flash error={f.error} ok={f.ok} />
      <form className="mb-4"><input name="q" defaultValue={q} placeholder="Search yacht, alias, company, berth…" className="input max-w-sm" /></form>
      {suppliers.length === 0 ? <Empty>{q ? "No match." : "No suppliers yet. Add one to start recording bills."}</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Yacht</th><th>Company</th><th>Berth</th><th>Pax</th><th>Comm.</th><th>Contact</th><th>Bank</th><th>PayNow</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td><Link className="font-medium text-brand" href={`/suppliers/${s.id}`}>{s.name}</Link>{s.alias && s.alias !== s.name && <div className="text-xs text-slate-400">{s.alias}</div>}</td>
                  <td>{s.company_name ?? "—"}</td>
                  <td>{s.berth ?? "—"}</td>
                  <td>{s.capacity ?? "—"}</td>
                  <td>{s.commission_pct != null ? `${s.commission_pct}%` : "—"}</td>
                  <td className="text-xs">{s.captain_contact ?? "—"}</td>
                  <td>{s.bank_complete ? <><span>{s.bank_name}</span><div className="font-mono text-xs text-slate-400">{s.account_number}</div></> : <span className="text-amber-600">Missing</span>}</td>
                  <td className="text-xs">{s.paynow_value ? <>{s.paynow_type === "MOBILE" ? "Mobile" : "UEN"}<div className="font-mono">{s.paynow_value}</div></> : "—"}</td>
                  <td>{s.is_active ? "Active" : <span className="text-slate-400">Inactive</span>}</td>
                  <td><Link href={`/suppliers/${s.id}`} className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-brand hover:bg-slate-50">Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
