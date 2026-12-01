"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { COLUMNS, PRIORITIES, STAGE_LABEL, isoToSgInput, sgInputToIso } from "@/lib/tasks";
import type { Deal, Member, Task, TaskPriority, TaskStatus, Team } from "@/lib/types";
import type { TaskInput } from "@/app/(app)/tasks/actions";

type DealLite = Pick<Deal, "id" | "client_name" | "stage" | "charter_date" | "yacht">;

export function TaskDrawer({ task, members, deal, currentUserId, onClose, onSave, onDelete }: {
  task: Task | null; members: Member[]; deal?: DealLite; currentUserId: string;
  onClose: () => void; onSave: (t: TaskInput) => Promise<string | null>; onDelete: (id: string) => Promise<string | null>;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [team, setTeam] = useState<Team>(task?.team ?? "operations");
  const [ownerId, setOwnerId] = useState<string>(task ? task.owner_id ?? "" : currentUserId);
  const [due, setDue] = useState(isoToSgInput(task?.due_at ?? null));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const res = await onSave({ id: task?.id, title, description, status, priority, team, owner_id: ownerId || null, due_at: sgInputToIso(due) });
    setBusy(false);
    if (res) setErr(res);
  }

  async function remove() {
    if (!task || !confirm(`Delete "${task.title}"?`)) return;
    setBusy(true);
    const res = await onDelete(task.id);
    setBusy(false);
    if (res) setErr(res);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/20" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">{task ? "Task details" : "New task"}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        <div className="flex-1 space-y-5 px-6 py-6">
          {deal && (
            <Link href={`/leads/${deal.id}`} className="block rounded-lg border border-slate-200 px-4 py-3 text-sm hover:border-brand">
              <div className="font-medium text-slate-900">{deal.client_name}</div>
              <div className="text-xs text-slate-500">
                {STAGE_LABEL[deal.stage]}{deal.yacht && ` · ${deal.yacht}`}{deal.charter_date && ` · Charter ${deal.charter_date.split("-").reverse().join("/")}`}
                {task?.step_no != null && ` · Procedure step ${task.step_no}`}
              </div>
            </Link>
          )}

          <div>
            <label className="label">Title</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus={!task} />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          {task && task.links?.length > 0 && (
            <div>
              <label className="label">Links</label>
              <div className="flex flex-wrap gap-2">
                {task.links.map((l) => (
                  <a key={l.url} href={l.url} target={l.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer"
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs text-brand hover:border-brand">{l.label} ↗</a>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="label">Stage</label>
            <div className="inline-flex w-full rounded-lg border border-slate-200 p-0.5">
              {COLUMNS.map((c) => (
                <button type="button" key={c.key} onClick={() => setStatus(c.key)}
                  className={`flex-1 rounded-md py-1.5 text-sm ${status === c.key ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-50"}`}>{c.label}</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Owner</label>
              <select className="input" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                <option value="">Unassigned</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}{m.id === currentUserId ? " (me)" : ""}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Team</label>
              <select className="input" value={team} onChange={(e) => setTeam(e.target.value as Team)}>
                <option value="sales">Sales</option>
                <option value="operations">Operations</option>
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Due (SG time)</label>
              <input type="datetime-local" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          </div>

          {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
          {task ? <button type="button" onClick={remove} disabled={busy} className="text-sm text-slate-400 hover:text-red-600">Delete</button> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : task ? "Save" : "Add task"}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
