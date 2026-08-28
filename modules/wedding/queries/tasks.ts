import { createClient } from "@/lib/supabase/server";
import type { WeddingTask } from "@/types/database";

export async function getTasks(): Promise<WeddingTask[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_tasks")
    .select("*")
    .order("priority", { ascending: false })
    .order("due_date", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as WeddingTask[];
}

export async function getTaskStats() {
  const tasks = await getTasks();
  const today = new Date().toISOString().slice(0, 10);
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  return {
    total,
    done,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    todo: tasks.filter((t) => t.status === "todo").length,
    blocked: tasks.filter((t) => t.status === "blocked").length,
    critical: tasks.filter((t) => t.priority === "critical" && t.status !== "done" && t.status !== "cancelled").length,
    overdue: tasks.filter((t) => t.due_date && t.due_date < today && t.status !== "done" && t.status !== "cancelled").length,
    percentComplete: total > 0 ? Math.round((done / total) * 100) : 0,
  };
}
