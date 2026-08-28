"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { MENU_COURSES } from "@/lib/menu/types";
import type { MenuCourse, MenuDiet } from "@/lib/menu/types";

export type MenuOptionsActionResult = { error: string } | { success: true };

const optionSchema = z.object({
  course: z.enum(["entrada", "principal", "postre"]),
  diet: z.enum(["standard", "vegetarian", "vegetarian_fixed"]),
  option_index: z.coerce.number().int().refine((n) => n === 1 || n === 2),
  label: z.string().trim().min(1, "El nombre del plato es obligatorio.").max(200),
  description: z.string().trim().max(160).optional(),
});

const upsertSchema = z.object({
  wedding_event_id: z.string().uuid("Evento inválido."),
  // 10 filas base (entrada/principal estándar+vegetariano × 2 + postre estándar × 2)
  // + 0–2 platos fijos vegetarianos opcionales (entrada / principal).
  options: z.array(optionSchema).min(10).max(14),
});

export async function upsertMenuOptionsAction(
  formData: FormData
): Promise<MenuOptionsActionResult> {
  const actor = await requireAdmin();

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("options") ?? "[]"));
  } catch {
    return { error: "Datos del menú inválidos." };
  }

  const parsed = upsertSchema.safeParse({
    wedding_event_id: formData.get("wedding_event_id"),
    options: raw,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Menú inválido." };

  const weddingEventId = parsed.data.wedding_event_id;

  const { data: event, error: eventError } = await adminClient
    .from("wedding_events")
    .select("id")
    .eq("id", weddingEventId)
    .single();
  if (eventError || !event) return { error: "Evento no encontrado." };

  const now = new Date().toISOString();

  for (const opt of parsed.data.options) {
    const { error } = await adminClient
      .from("wedding_menu_options")
      .upsert(
        {
          wedding_event_id: weddingEventId,
          course: opt.course as MenuCourse,
          diet: opt.diet as MenuDiet,
          option_index: opt.option_index as 1 | 2,
          label: opt.label,
          description:
            opt.course === "principal" && opt.description?.trim()
              ? opt.description.trim()
              : null,
          updated_at: now,
        },
        { onConflict: "wedding_event_id,course,diet,option_index" }
      );

    if (error) return { error: "No se pudo guardar el menú. Intenta de nuevo." };
  }

  await adminClient
    .from("wedding_menu_options")
    .delete()
    .eq("wedding_event_id", weddingEventId)
    .eq("course", "postre")
    .eq("diet", "vegetarian");

  await writeAuditLog({
    actorId: actor.id,
    action: "menu_options_updated",
    entity: "wedding_menu_options",
    entityId: weddingEventId,
    metadata: { courses: MENU_COURSES },
  });

  revalidatePath("/admin/content");
  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  revalidatePath("/invite");
  return { success: true };
}
