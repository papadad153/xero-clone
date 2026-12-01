import Link from "next/link";
import { getSessionProfile } from "@/lib/auth";
import { Empty, Flash, PageHeader } from "@/components/ui";
import { readFlash, type SP } from "@/lib/flash";
import { SOURCES, STAGES, STAGE_LABEL, TOTAL_STEPS } from "@/lib/tasks";
import { fmtDate } from "@/lib/format";
import type { Deal } from "@/lib/types";

export default async function LeadsPage({ searchParams }: { searchParams: SP }) {
  const f = await readFlash(searchParams);
  const stage = f.get("stage") ?? "active";
  const { supabase } = await getSessionProfile();
  let q = supabase.from("deals").select("*").order("lead_received_at", { ascending: false }).limit(300);
  if (stage === "active") q = q.not("stage", "in", "(completed,lost)");
  else if (stage !== "all") q = q.eq("stage", stage);
  const [{ data }, { data: tasks }, { data: members }] = await Promise.all([
    q,
    supabase.from("tasks").select("deal_id,status,step_no,title").not("deal_id", "is", null),
    supabase.from("profiles").select("id,full_name,email"),
  ]);
  const deals = (data ?? []) as Deal[];
  const who = new Map((members ?? []).map((m) => [m.id, m.full_name || m.email]));
  const prog = new Map<string, { done: number; next?: string }>();
  for (const t of (tasks ?? []).sort((a, b) => (a.step_no ?? 0) - (b.step_no ?? 0))) {
    const p = prog.get(t.deal_id!) ?? { done: 0 };
    if (t.status === "done") p.done++; else if (!p.next) p.next = t.title;
    prog.set(t.deal_id!, p);
  }
  const src = Object.fromEntries(SOURCES.map((s) => [s.key, s.label]));
  const tabs = [{ key: "active", label: "Active" }, ...STAGES.map((s) => ({ key: s.key as string, label: s.label })), { key: "all", label: "All" }];

  return (
    <>
      <PageHeader title="Leads & charters" sub="Each lead follows the 12-step procedure from first contact to filed invoices."
        action={<Link href="/leads/new" className="btn-primary">+ New lead</Link>} />
      <Flash error={f.error} ok={f.ok} />
      <div className="mb-6 flex flex-wrap gap-1">
        {tabs.map((t) => (
          <Link key={t.key} href={`/leads?stage=${t.key}`}
            className={`rounded-full px-3 py-1.5 text-sm ${stage === t.key ? "bg-brand-light text-brand" : "text-slate-600 hover:bg-white"}`}>{t.label}</Link>
        ))}
      </div>
      {deals.length === 0 ? <Empty>No leads here.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {deals.map((d) => {
            const p = prog.get(d.id) ?? { done: 0 };
            const pct = Math.round((p.done / TOTAL_STEPS) * 100);
            return (
              <Link key={d.id} href={`/leads/${d.id}`} className="card block transition hover:border-brand">
                <div className="mb-1 flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{d.client_name}</h3>
                  <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{STAGE_LABEL[d.stage]}</span>
                </div>
                <p className="text-xs text-slate-500">
                  {src[d.source]} · {d.charter_date ? `Charter ${fmtDate(d.charter_date)}` : "No charter date"}{d.yacht && ` · ${d.yacht}`}
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand" style={{ width: `${pct}%` }} /></div>
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span className="truncate">{p.next ? `Next: ${p.next}` : "All steps done"}</span>
                  <span>{p.done}/{TOTAL_STEPS}</span>
                </div>
                <p className="mt-3 text-xs text-slate-400">Rep: {d.sales_rep_id ? who.get(d.sales_rep_id) : "—"} · COO: {d.coo_owner_id ? who.get(d.coo_owner_id) : "—"}</p>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
