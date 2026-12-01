import { getSessionProfile } from "@/lib/auth";
import { TaskBoard } from "@/components/board/TaskBoard";
import type { Deal, Member, Task } from "@/lib/types";

export default async function TasksPage() {
  const { supabase, user } = await getSessionProfile();
  const since = new Date(Date.now() - 14 * 86400_000).toISOString();
  const [{ data: open }, { data: done }, { data: members }, { data: deals }] = await Promise.all([
    supabase.from("tasks").select("*").neq("status", "done").order("position"),
    supabase.from("tasks").select("*").eq("status", "done").gte("completed_at", since).order("completed_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("id,email,full_name").neq("role", "pending").order("full_name"),
    supabase.from("deals").select("id,client_name,stage,charter_date,yacht").neq("stage", "lost"),
  ]);
  return (
    <TaskBoard
      initialTasks={[...((open ?? []) as Task[]), ...((done ?? []) as Task[])]}
      members={(members ?? []) as Member[]}
      deals={(deals ?? []) as Pick<Deal, "id" | "client_name" | "stage" | "charter_date" | "yacht">[]}
      currentUserId={user.id}
    />
  );
}
