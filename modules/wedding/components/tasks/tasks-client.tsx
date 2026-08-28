"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, CheckSquare, Square, AlertTriangle } from "lucide-react";
import { StatusBadge } from "../shared/status-badge";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import {
  createTaskAction, updateTaskAction,
  toggleTaskDoneAction, deleteTaskAction,
} from "@/modules/wedding/actions/tasks";
import type { WeddingTask, TaskStatus, TaskPriority } from "@/types/database";
import { CheckSquare as CheckIcon, ListTodo, Clock } from "lucide-react";

interface TaskFormProps {
  initial?: Partial<WeddingTask>;
  onClose: () => void;
  onSave: (fd: FormData, id?: string) => Promise<void>;
}

function TaskForm({ initial, onClose, onSave }: TaskFormProps) {
  const [isPending, startTransition] = useTransition();
  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => { await onSave(fd, initial?.id); onClose(); });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">{initial?.id ? "Editar tarea" : "Nueva tarea"}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Título *</label>
            <input name="title" required defaultValue={initial?.title} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Prioridad</label>
              <select name="priority" defaultValue={initial?.priority ?? "medium"} className={inputCls}>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Estado</label>
              <select name="status" defaultValue={initial?.status ?? "todo"} className={inputCls}>
                <option value="todo">Pendiente</option>
                <option value="in_progress">En progreso</option>
                <option value="blocked">Bloqueado</option>
                <option value="done">Listo</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Categoría</label>
              <input name="category" defaultValue={initial?.category ?? ""} className={inputCls} placeholder="Ej: Logística" />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Fecha límite</label>
              <input name="due_date" type="date" defaultValue={initial?.due_date ?? ""} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Asignado a</label>
            <input name="assigned_to" defaultValue={initial?.assigned_to ?? ""} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Descripción</label>
            <textarea name="description" rows={2} defaultValue={initial?.description ?? ""} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancelar</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props {
  tasks: WeddingTask[];
  stats: { total: number; done: number; inProgress: number; todo: number; blocked: number; critical: number; overdue: number; percentComplete: number };
}

export function TasksClient({ tasks, stats }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState<WeddingTask | null>(null);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [isPending, startTransition] = useTransition();

  const today = new Date().toISOString().slice(0, 10);

  async function handleSave(fd: FormData, id?: string) {
    const result = id ? await updateTaskAction(id, fd) : await createTaskAction(fd);
    if ("error" in result) toast.error(result.error); else toast.success(id ? "Tarea actualizada." : "Tarea creada.");
  }

  function handleToggle(id: string, status: string) {
    startTransition(async () => {
      const result = await toggleTaskDoneAction(id, status);
      if ("error" in result) toast.error(result.error);
    });
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta tarea?")) return;
    startTransition(async () => {
      const result = await deleteTaskAction(id);
      if ("error" in result) toast.error(result.error); else toast.success("Tarea eliminada.");
    });
  }

  const categories = [...new Set(tasks.map((t) => t.category).filter(Boolean))];

  const filtered = tasks.filter((t) => {
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    if (filterCategory !== "all" && (t.category ?? "none") !== filterCategory) return false;
    return true;
  });

  const selCls = "h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Completadas" value={`${stats.done}/${stats.total}`} icon={CheckIcon} variant="success" sub={`${stats.percentComplete}% completado`} />
        <KpiCard label="En progreso" value={stats.inProgress} icon={Clock} variant={stats.inProgress > 0 ? "warning" : "default"} />
        <KpiCard label="Críticas" value={stats.critical} icon={AlertTriangle} variant={stats.critical > 0 ? "danger" : "default"} />
        <KpiCard label="Vencidas" value={stats.overdue} icon={AlertTriangle} variant={stats.overdue > 0 ? "danger" : "default"} />
      </div>

      {/* Progress bar */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <div className="flex justify-between text-xs mb-2">
          <span className="font-medium text-neutral-700">Progreso general</span>
          <span className="font-bold text-neutral-800">{stats.percentComplete}%</span>
        </div>
        <div className="h-3 rounded-full bg-neutral-100">
          <div className="h-3 rounded-full bg-emerald-500 transition-all" style={{ width: `${stats.percentComplete}%` }} />
        </div>
        <div className="flex gap-4 mt-3 text-[10px] text-neutral-400">
          <span>Pendientes: <strong>{stats.todo}</strong></span>
          <span>En progreso: <strong>{stats.inProgress}</strong></span>
          <span>Bloqueadas: <strong>{stats.blocked}</strong></span>
          <span>Listas: <strong>{stats.done}</strong></span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">Tareas ({filtered.length})</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as TaskStatus | "all")} className={selCls}>
              <option value="all">Todos los estados</option>
              <option value="todo">Pendiente</option>
              <option value="in_progress">En progreso</option>
              <option value="blocked">Bloqueado</option>
              <option value="done">Listo</option>
            </select>
            <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | "all")} className={selCls}>
              <option value="all">Todas las prioridades</option>
              <option value="critical">Crítica</option>
              <option value="high">Alta</option>
              <option value="medium">Media</option>
              <option value="low">Baja</option>
            </select>
            {categories.length > 0 && (
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={selCls}>
                <option value="all">Todas las categorías</option>
                {categories.map((c) => <option key={c!} value={c!}>{c}</option>)}
              </select>
            )}
            <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700">
              <Plus className="h-3.5 w-3.5" /> Nueva tarea
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={ListTodo} title="Sin tareas" description="Agrega tareas para hacer seguimiento de todo." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {filtered.map((task) => {
              const overdue = task.due_date && task.due_date < today && task.status !== "done" && task.status !== "cancelled";
              const isDone = task.status === "done";
              return (
                <div key={task.id} className={`flex items-start gap-3 px-5 py-3.5 hover:bg-neutral-50 ${overdue ? "bg-red-50/30" : ""}`}>
                  <button
                    onClick={() => handleToggle(task.id, task.status)}
                    disabled={isPending}
                    className={`mt-0.5 shrink-0 transition-colors ${isDone ? "text-emerald-500" : "text-neutral-300 hover:text-neutral-500"}`}
                  >
                    {isDone ? <CheckSquare className="h-4.5 w-4.5" /> : <Square className="h-4.5 w-4.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${isDone ? "line-through text-neutral-400" : "text-neutral-800"}`}>
                      {task.title}
                      {overdue && <AlertTriangle className="inline ml-1.5 h-3.5 w-3.5 text-red-500" />}
                    </p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <StatusBadge status={task.priority} size="xs" />
                      <StatusBadge status={task.status} size="xs" />
                      {task.category && <span className="text-[10px] text-neutral-400 bg-neutral-100 px-1.5 py-0.5 rounded-full">{task.category}</span>}
                      {task.assigned_to && <span className="text-[10px] text-neutral-400">{task.assigned_to}</span>}
                      {task.due_date && <span className={`text-[10px] ${overdue ? "text-red-500 font-medium" : "text-neutral-400"}`}>{task.due_date}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => setEditTask(task)} className="p-1 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50"><Pencil className="h-3.5 w-3.5" /></button>
                    <button onClick={() => handleDelete(task.id)} disabled={isPending} className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showForm && <TaskForm onClose={() => setShowForm(false)} onSave={handleSave} />}
      {editTask && <TaskForm initial={editTask} onClose={() => setEditTask(null)} onSave={handleSave} />}
    </div>
  );
}
