import { requireAdmin } from "@/lib/auth/session";
import { getTasks, getTaskStats } from "@/modules/wedding/queries/tasks";
import { TasksClient } from "@/modules/wedding/components/tasks/tasks-client";

export const metadata = { title: "Tareas — Boda" };

export default async function TasksPage() {
  await requireAdmin();
  const [tasks, stats] = await Promise.all([getTasks(), getTaskStats()]);
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Tareas</h1>
        <p className="text-sm text-neutral-500 mt-1">Checklist general de la planificación de la boda.</p>
      </div>
      <TasksClient tasks={tasks} stats={stats} />
    </div>
  );
}
