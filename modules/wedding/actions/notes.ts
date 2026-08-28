"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { success: true };

const noteSchema = z.object({
  title:    z.string().min(1, "Título requerido"),
  body:     z.string().default(""),
  category: z.string().optional(),
  pinned:   z.coerce.boolean().default(false),
});

export async function createNoteAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = noteSchema.safeParse({ ...raw, pinned: raw.pinned === "on" || raw.pinned === "true" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_notes").insert({ ...parsed.data, created_by: actor.id });
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/notes");
  return { success: true };
}

export async function updateNoteAction(id: string, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = noteSchema.safeParse({ ...raw, pinned: raw.pinned === "on" || raw.pinned === "true" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_notes").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/notes");
  return { success: true };
}

export async function togglePinNoteAction(id: string, pinned: boolean): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_notes").update({ pinned: !pinned }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/notes");
  return { success: true };
}

export async function deleteNoteAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_notes").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/notes");
  return { success: true };
}
