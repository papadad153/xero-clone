"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { COLUMNS, PRIORITIES, PRIORITY, TOTAL_STEPS, avatarTone, dueInfo, initials } from "@/lib/tasks";
import type { Deal, Member, Task, TaskStatus, Team } from "@/lib/types";
import { deleteTask, moveTask, saveTask, type TaskInput } from "@/app/(app)/tasks/actions";
import { TaskDrawer } from "./TaskDrawer";

type DealLite = Pick<Deal, "id" | "client_name" | "stage" | "charter_date" | "yacht">;
type OwnerFilter = "all" | "me" | "unassigned" | string;

export function TaskBoard({ initialTasks, members, deals, currentUserId }: {
  initialTasks: Task[]; members: Member[]; deals: DealLite[]; currentUserId: string;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [owner, setOwner] = useState<OwnerFilter>("all");
  const [team, setTeam] = useState<"all" | Team>("all");
  const [priority, setPriority] = useState<"all" | Task["priority"]>("all");
  const [q, setQ] = useState("");
  const [nextOnly, setNextOnly] = useState(true);
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => setTasks(initialTasks), [initialTasks]);

  // Live updates from teammates
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel("tasks-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(() => router.refresh(), 400);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [router]);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const dealMap = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);

  // For each lead, the lowest-numbered step that isn't done = the "next step"
  const nextStepByDeal = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) {
      if (!t.deal_id || t.step_no == null || t.status === "done") continue;
      const cur = m.get(t.deal_id);
      if (cur === undefined || t.step_no < cur) m.set(t.deal_id, t.step_no);
    }
    return m;
  }, [tasks]);

  const doneStepsByDeal = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks) if (t.deal_id && t.status === "done") m.set(t.deal_id, (m.get(t.deal_id) ?? 0) + 1);
    return m;
  }, [tasks]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.deal_id && !dealMap.has(t.deal_id)) return false; // lost leads
      if (owner === "me" && t.owner_id !== currentUserId) return false;
      if (owner === "unassigned" && t.owner_id) return false;
      if (!["all", "me", "unassigned"].includes(owner) && t.owner_id !== owner) return false;
      if (team !== "all" && t.team !== team) return false;
      if (priority !== "all" && t.priority !== priority) return false;
      if (nextOnly && t.deal_id && t.status === "todo" && t.step_no !== nextStepByDeal.get(t.deal_id)) return false;
      if (needle) {
        const deal = t.deal_id ? dealMap.get(t.deal_id)?.client_name ?? "" : "";
        if (!`${t.title} ${t.description ?? ""} ${deal}`.toLowerCase().includes(needle)) return false;
      }
      return true;
    });
  }, [tasks, owner, team, priority, q, nextOnly, nextStepByDeal, dealMap, currentUserId]);

  const byCol = useMemo(() => {
    const out: Record<TaskStatus, Task[]> = { todo: [], doing: [], done: [] };
    for (const t of visible) out[t.status].push(t);
    out.todo.sort((a, b) => a.position - b.position);
    out.doing.sort((a, b) => a.position - b.position);
    out.done.sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
    return out;
  }, [visible]);

  const overdueCount = visible.filter((t) => t.status !== "done" && t.due_at && new Date(t.due_at) < new Date()).length;

  function move(id: string, status: TaskStatus, beforeId?: string) {
    const col = byCol[status].filter((t) => t.id !== id);
    let position: number;
    if (beforeId) {
      const idx = col.findIndex((t) => t.id === beforeId);
      const prev = col[idx - 1]?.position;
      const next = col[idx]?.position ?? Date.now() / 1000;
      position = prev === undefined ? next - 1 : (prev + next) / 2;
    } else {
      position = (col.length ? Math.max(...col.map((t) => t.position)) : Date.now() / 1000) + 1;
    }
    const prevTasks = tasks;
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status, position, completed_at: status === "done" ? new Date().toISOString() : null } : t)));
    start(async () => {
      const res = await moveTask(id, status, position);
      if (res.error) { setError(res.error); setTasks(prevTasks); }
    });
  }

  async function save(input: TaskInput) {
    const res = await saveTask(input);
    if (res.error) return res.error;
    if (res.task) setTasks((ts) => (input.id ? ts.map((t) => (t.id === res.task!.id ? res.task! : t)) : [...ts, res.task!]));
    setEditing(null);
    return null;
  }

  async function remove(id: string) {
    const res = await deleteTask(id);
    if (res.error) return res.error;
    setTasks((ts) => ts.filter((t) => t.id !== id));
    setEditing(null);
    return null;
  }

  const ownerChips: { key: OwnerFilter; label: string; avatar?: Member }[] = [
    { key: "all", label: "Everyone" },
    { key: "me", label: "My tasks" },
    ...members.filter((m) => m.id !== currentUserId).map((m) => ({ key: m.id, label: m.full_name || m.email, avatar: m })),
    { key: "unassigned", label: "Unassigned" },
  ];

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Task board</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sales &amp; operations · {visible.filter((t) => t.status !== "done").length} open
            {overdueCount > 0 && <span className="text-red-600"> · {overdueCount} overdue</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/leads/new" className="btn-secondary">+ New lead</Link>
          <button className="btn-primary" onClick={() => setEditing("new")}>+ New task</button>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {ownerChips.map((c) => (
            <button key={c.key} onClick={() => setOwner(c.key)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition ${owner === c.key
                ? "border-brand bg-brand-light text-brand" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
              {c.avatar && <Avatar member={c.avatar} size="xs" />}
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["all", "sales", "operations"] as const).map((k) => (
              <button key={k} onClick={() => setTeam(k)}
                className={`rounded-md px-3 py-1 text-sm capitalize ${team === k ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}>
                {k === "all" ? "All teams" : k}
              </button>
            ))}
          </div>
          <select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600">
            <option value="all">Any priority</option>
            {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks or clients…"
            className="w-56 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-brand focus:outline-none" />
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-slate-600" title="For leads, show only the next step of the procedure in To do">
            <input type="checkbox" checked={nextOnly} onChange={(e) => setNextOnly(e.target.checked)} className="accent-brand" />
            Lead procedure: next step only
          </label>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}<button onClick={() => setError(null)} className="text-red-500">✕</button>
        </div>
      )}

      {/* Columns */}
      <div className="grid gap-6 md:grid-cols-3">
        {COLUMNS.map((col) => (
          <section key={col.key}
            onDragOver={(e) => { e.preventDefault(); setOverCol(col.key); }}
            onDragLeave={() => setOverCol((c) => (c === col.key ? null : c))}
            onDrop={(e) => { e.preventDefault(); if (dragId) move(dragId, col.key); setDragId(null); setOverCol(null); }}
            className={`flex min-h-[60vh] flex-col rounded-xl p-3 transition ${overCol === col.key ? "bg-brand-light ring-2 ring-brand/30" : "bg-slate-100/70"}`}>
            <header className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-700">{col.label}</h2>
                <span className="rounded-full bg-white px-2 text-xs font-medium text-slate-500">{byCol[col.key].length}</span>
              </div>
              {col.key === "done" && <span className="text-xs text-slate-400">last 14 days</span>}
            </header>
            <div className="flex flex-1 flex-col gap-3">
              {byCol[col.key].map((t) => (
                <TaskCard key={t.id} task={t}
                  owner={t.owner_id ? memberMap.get(t.owner_id) : undefined}
                  deal={t.deal_id ? dealMap.get(t.deal_id) : undefined}
                  dealDone={t.deal_id ? doneStepsByDeal.get(t.deal_id) ?? 0 : 0}
                  dragging={dragId === t.id}
                  onOpen={() => setEditing(t)}
                  onDragStart={() => setDragId(t.id)}
                  onDragEnd={() => { setDragId(null); setOverCol(null); }}
                  onDropBefore={() => { if (dragId && dragId !== t.id) move(dragId, col.key, t.id); setDragId(null); setOverCol(null); }}
                  onMove={(s) => move(t.id, s)}
                />
              ))}
              {byCol[col.key].length === 0 && (
                <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400">
                  {col.key === "todo" ? "Nothing to do" : col.key === "doing" ? "Drag a card here to start" : "Nothing finished yet"}
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      {editing && (
        <TaskDrawer
          task={editing === "new" ? null : editing}
          members={members}
          deal={editing !== "new" && editing.deal_id ? dealMap.get(editing.deal_id) : undefined}
          currentUserId={currentUserId}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={remove}
        />
      )}
    </div>
  );
}

function TaskCard({ task, owner, deal, dealDone, dragging, onOpen, onDragStart, onDragEnd, onDropBefore, onMove }: {
  task: Task; owner?: Member; deal?: DealLite; dealDone: number; dragging: boolean;
  onOpen: () => void; onDragStart: () => void; onDragEnd: () => void; onDropBefore: () => void; onMove: (s: TaskStatus) => void;
}) {
  const p = PRIORITY[task.priority];
  const due = dueInfo(task.due_at, task.status === "done");
  const idx = COLUMNS.findIndex((c) => c.key === task.status);
  const dueClass = { overdue: "text-red-600 font-medium", soon: "text-amber-600 font-medium", normal: "text-slate-500", none: "text-slate-400" }[due.tone];

  return (
    <article draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStart(); }} onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropBefore(); }}
      onClick={onOpen}
      className={`group cursor-pointer rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow ${dragging ? "opacity-40" : ""} ${task.status === "done" ? "opacity-70" : ""}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 text-xs font-medium ${p.text}`}>
          <span className={`h-2 w-2 rounded-full ${p.dot}`} />{p.label}
        </span>
        <span className="text-[11px] uppercase tracking-wide text-slate-400">{task.team}</span>
      </div>
      <h3 className={`text-sm font-medium leading-snug text-slate-900 ${task.status === "done" ? "line-through decoration-slate-300" : ""}`}>{task.title}</h3>
      {deal && (
        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <span className="truncate rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">{deal.client_name}</span>
          {task.step_no != null && <span>Step {task.step_no} · {dealDone}/{TOTAL_STEPS} done</span>}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between">
        <span className={`flex items-center gap-1 text-xs ${dueClass}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
          {due.tone === "overdue" ? `Overdue · ${due.label}` : due.label}
        </span>
        <div className="flex items-center gap-1">
          <div className="hidden gap-0.5 group-hover:flex" onClick={(e) => e.stopPropagation()}>
            {idx > 0 && <button title="Move left" onClick={() => onMove(COLUMNS[idx - 1].key)} className="rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">←</button>}
            {idx < COLUMNS.length - 1 && <button title="Move right" onClick={() => onMove(COLUMNS[idx + 1].key)} className="rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">→</button>}
          </div>
          {owner ? <Avatar member={owner} /> : <span title="Unassigned" className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400">?</span>}
        </div>
      </div>
    </article>
  );
}

export function Avatar({ member, size = "sm" }: { member: Member; size?: "xs" | "sm" }) {
  const dim = size === "xs" ? "h-5 w-5 text-[9px]" : "h-6 w-6 text-[10px]";
  return (
    <span title={member.full_name || member.email}
      className={`flex ${dim} shrink-0 items-center justify-center rounded-full font-semibold ${avatarTone(member.id)}`}>
      {initials(member.full_name, member.email)}
    </span>
  );
}
