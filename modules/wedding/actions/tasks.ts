"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const taskSchema = z.object({
  title:       z.string().min(1, "Título requerido"),
  description: z.string().optional(),
  category:    z.string().optional(),
  status:      z.enum(["todo","in_progress","blocked","done","cancelled"]).default("todo"),
  priority:    z.enum(["low","medium","high","critical"]).default("medium"),
  due_date:    z.string().nullable().optional(),
  assigned_to: z.string().optional(),
  notes:       z.string().optional(),
});

export async function createTaskAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = taskSchema.safeParse({ ...raw, due_date: raw.due_date === "" ? null : raw.due_date });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_tasks").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_tasks", entityId: data?.id });
  revalidatePath("/admin/wedding/tasks");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updateTaskAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = taskSchema.safeParse({ ...raw, due_date: raw.due_date === "" ? null : raw.due_date });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const completedAt = parsed.data.status === "done" ? new Date().toISOString() : undefined;

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_tasks").update({
    ...parsed.data,
    ...(completedAt !== undefined ? { completed_at: completedAt } : {}),
  }).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_tasks", entityId: id });
  revalidatePath("/admin/wedding/tasks");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function toggleTaskDoneAction(id: string, currentStatus: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const newStatus = currentStatus === "done" ? "todo" : "done";
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_tasks").update({
    status: newStatus,
    completed_at: newStatus === "done" ? new Date().toISOString() : null,
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/tasks");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function deleteTaskAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_tasks").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/tasks");
  return { success: true };
}
