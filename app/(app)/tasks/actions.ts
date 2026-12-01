"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbError } from "@/lib/auth";
import type { Task, TaskPriority, TaskStatus, Team } from "@/lib/types";

type Result = { error?: string; task?: Task };

export type TaskInput = {
  id?: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  team: Team;
  owner_id: string | null;
  due_at: string | null;
};

const STATUSES = ["todo", "doing", "done"];
const PRIOS = ["low", "medium", "high", "urgent"];

export async function saveTask(input: TaskInput): Promise<Result> {
  if (!input.title?.trim()) return { error: "Title is required." };
  if (!STATUSES.includes(input.status) || !PRIOS.includes(input.priority)) return { error: "Invalid status or priority." };
  const supabase = await createClient();
  const row = {
    title: input.title.trim(),
    description: input.description?.trim() || null,
    status: input.status,
    priority: input.priority,
    team: input.team === "sales" ? "sales" : "operations",
    owner_id: input.owner_id || null,
    due_at: input.due_at || null,
  };
  const q = input.id
    ? supabase.from("tasks").update(row).eq("id", input.id).select("*").single()
    : supabase.from("tasks").insert(row).select("*").single();
  const { data, error } = await q;
  if (error) return { error: dbError(error) };
  revalidatePath("/tasks");
  return { task: data as Task };
}

export async function moveTask(id: string, status: TaskStatus, position: number): Promise<Result> {
  if (!STATUSES.includes(status) || !Number.isFinite(position)) return { error: "Invalid move." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks").update({ status, position }).eq("id", id).select("*").single();
  if (error) return { error: dbError(error) };
  revalidatePath("/tasks");
  if (data?.deal_id) revalidatePath(`/leads/${data.deal_id}`);
  return { task: data as Task };
}

export async function deleteTask(id: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return { error: dbError(error) };
  revalidatePath("/tasks");
  return {};
}
