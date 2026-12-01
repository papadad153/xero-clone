import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { Empty, Flash, LinkButton, PageHeader } from "@/components/ui";
import { fmtDate, money } from "@/lib/format";
import { readFlash, type SP } from "@/lib/flash";
import type { Invoice } from "@/lib/types";

const STYLE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700", sent: "bg-sky-100 text-sky-800", paid: "bg-emerald-100 text-emerald-800", void: "bg-slate-200 text-slate-500 line-through",
};

export default async function InvoicesPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const q = (f.get("q") ?? "").trim().toLowerCase();
  const { supabase } = await getSessionProfile();
  const { data } = await supabase.from("invoices").select("*").order("year", { ascending: false }).order("seq", { ascending: false });
  const all = (data ?? []) as Invoice[];
  const rows = q ? all.filter((i) => [i.invoice_no, i.client_company, i.yacht_name].some((v) => v.toLowerCase().includes(q))) : all;
  return (
    <>
      <PageHeader title="Invoices" sub="Client invoices. Money owed to suppliers is under Bills." action={<LinkButton href="/invoices/new">+ New invoice</LinkButton>} />
      <Flash error={f.error} ok={f.ok} />
      <form className="mb-4"><input name="q" defaultValue={q} placeholder="Search invoice no., client or yacht…" className="input max-w-sm" /></form>
      {rows.length === 0 ? <Empty>{q ? "No match." : "No invoices yet."}</Empty> : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead><tr><th>Invoice no.</th><th>Date</th><th>Client</th><th>Yacht</th><th>Charter date</th><th className="num">Total</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td><Link className="font-medium text-brand" href={`/invoices/${i.id}`}>{i.invoice_no}</Link></td>
                  <td>{fmtDate(i.invoice_date)}</td><td>{i.client_company}</td><td>{i.yacht_name}</td><td>{fmtDate(i.charter_date)}</td>
                  <td className="num">{money(i.total)}</td>
                  <td><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STYLE[i.status]}`}>{i.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
