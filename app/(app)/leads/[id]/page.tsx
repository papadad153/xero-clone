import { notFound } from "next/navigation";
import { getSessionProfile } from "@/lib/auth";
import { Flash, PageHeader } from "@/components/ui";
import { LeadForm } from "@/components/LeadForm";
import { readFlash, type SP } from "@/lib/flash";
import { PRIORITY, SOURCES, STAGE_LABEL, TOTAL_STEPS, dueInfo } from "@/lib/tasks";
import { fmtDateTime } from "@/lib/format";
import type { Deal, Member, Task } from "@/lib/types";
import { setStep, updateDeal } from "../actions";

export default async function LeadDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const f = await readFlash(searchParams);
  const { supabase, user } = await getSessionProfile();
  const [{ data: deal }, { data: tasks }, { data: members }] = await Promise.all([
    supabase.from("deals").select("*").eq("id", id).single(),
    supabase.from("tasks").select("*").eq("deal_id", id).order("step_no"),
    supabase.from("profiles").select("id,email,full_name").neq("role", "pending").order("full_name"),
  ]);
  if (!deal) notFound();
  const d = deal as Deal;
  const steps = (tasks ?? []) as Task[];
  const who = new Map(((members ?? []) as Member[]).map((m) => [m.id, m.full_name || m.email]));
  const done = steps.filter((t) => t.status === "done").length;
  const src = SOURCES.find((s) => s.key === d.source)?.label;

  return (
    <div className="max-w-5xl">
      <PageHeader title={d.client_name}
        sub={`${STAGE_LABEL[d.stage]} · ${src} lead received ${fmtDateTime(d.lead_received_at)} · ${done}/${TOTAL_STEPS} steps done`} />
      <Flash error={f.error} ok={f.ok} />

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Procedure</h2>
          <ol className="space-y-2">
            <li className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs text-white">✓</span>
              <span className="text-slate-500">1. Lead received via {src}</span>
            </li>
            {steps.map((t) => {
              const due = dueInfo(t.due_at, t.status === "done");
              const isDone = t.status === "done";
              return (
                <li key={t.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                  <div className="flex items-start gap-3">
                    <form action={setStep}>
                      <input type="hidden" name="deal_id" value={d.id} /><input type="hidden" name="task_id" value={t.id} />
                      <input type="hidden" name="status" value={isDone ? "todo" : "done"} />
                      <button title={isDone ? "Mark not done" : "Mark done"}
                        className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border text-xs ${isDone ? "border-brand bg-brand text-white" : t.status === "doing" ? "border-brand text-brand" : "border-slate-300 text-transparent hover:border-brand hover:text-brand"}`}>✓</button>
                    </form>
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-medium ${isDone ? "text-slate-400 line-through" : "text-slate-900"}`}>{t.step_no}. {t.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="uppercase tracking-wide">{t.team}</span>
                        <span>{t.owner_id ? who.get(t.owner_id) : "Unassigned"}</span>
                        <span className={PRIORITY[t.priority].text}>{PRIORITY[t.priority].label}</span>
                        {t.due_at && <span className={due.tone === "overdue" ? "text-red-600" : ""}>{due.tone === "overdue" ? "Overdue · " : "Due "}{due.label}</span>}
                        {t.status === "doing" && <span className="text-brand">In progress</span>}
                        {t.links?.map((l) => (
                          <a key={l.url} href={l.url} target={l.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer" className="text-brand hover:underline">{l.label} ↗</a>
                        ))}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Lead details</h2>
          <LeadForm deal={d} members={(members ?? []) as Member[]} action={updateDeal} currentUserId={user.id} />
          <p className="mt-2 text-xs text-slate-400">Changing the rep or COO owner reassigns their open steps.</p>
        </section>
      </div>
    </div>
  );
}
