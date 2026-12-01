import type { DealStage, LeadSource, TaskPriority, TaskStatus } from "@/lib/types";

export const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To do" },
  { key: "doing", label: "Doing" },
  { key: "done", label: "Done" },
];

export const PRIORITIES: { key: TaskPriority; label: string; dot: string; text: string }[] = [
  { key: "urgent", label: "Urgent", dot: "bg-red-500", text: "text-red-700" },
  { key: "high", label: "High", dot: "bg-orange-400", text: "text-orange-700" },
  { key: "medium", label: "Medium", dot: "bg-brand", text: "text-brand" },
  { key: "low", label: "Low", dot: "bg-slate-300", text: "text-slate-500" },
];
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.key, p])) as Record<TaskPriority, (typeof PRIORITIES)[number]>;

export const SOURCES: { key: LeadSource; label: string }[] = [
  { key: "lead_connector", label: "Lead Connector" },
  { key: "website", label: "Website" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "referral", label: "Referral" },
  { key: "other", label: "Other" },
];

export const STAGES: { key: DealStage; label: string }[] = [
  { key: "new", label: "New lead" },
  { key: "quoted", label: "Quoted" },
  { key: "won", label: "Won – booking" },
  { key: "confirmed", label: "Paid & confirmed" },
  { key: "completed", label: "Completed" },
  { key: "lost", label: "Lost" },
];
export const STAGE_LABEL = Object.fromEntries(STAGES.map((s) => [s.key, s.label])) as Record<DealStage, string>;

export const TOTAL_STEPS = 11; // procedure steps 2–12 generated per lead

/** "2026-12-01T10:05" (Singapore wall time) ⇄ ISO */
export function sgInputToIso(v: string): string | null {
  if (!v) return null;
  return new Date(`${v.length === 16 ? v : v.slice(0, 16)}:00+08:00`).toISOString();
}
export function isoToSgInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 8 * 3600_000);
  return d.toISOString().slice(0, 16);
}

export function dueInfo(iso: string | null, done: boolean): { label: string; tone: "none" | "overdue" | "soon" | "normal" } {
  if (!iso) return { label: "No due date", tone: "none" };
  const due = new Date(iso);
  const now = new Date();
  const sgDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore" }).format(d);
  const time = due.toLocaleTimeString("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", minute: "2-digit" });
  const sameDay = sgDay(due) === sgDay(now);
  const tomorrow = sgDay(due) === sgDay(new Date(now.getTime() + 86400_000));
  const label = sameDay ? `Today, ${time}` : tomorrow ? `Tomorrow, ${time}`
    : due.toLocaleDateString("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short" }) + (time !== "12:00 am" ? `, ${time}` : "");
  if (done) return { label, tone: "none" };
  if (due < now) return { label, tone: "overdue" };
  if (sameDay || due.getTime() - now.getTime() < 86400_000) return { label, tone: "soon" };
  return { label, tone: "normal" };
}

export function initials(name: string | null | undefined, email?: string): string {
  const s = (name || email || "?").trim();
  const parts = s.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

const AVATAR_TONES = ["bg-slate-200 text-slate-700", "bg-slate-800 text-white", "bg-slate-100 text-slate-600 ring-1 ring-slate-300", "bg-slate-500 text-white"];
export function avatarTone(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}
