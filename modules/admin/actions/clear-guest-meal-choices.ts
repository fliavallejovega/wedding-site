"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";

export type ClearGuestMealChoicesResult = { error: string } | { success: true };

const guestIdSchema = z.string().uuid("Invitado inválido.");

export async function clearGuestMealChoicesAction(
  guestId: string
): Promise<ClearGuestMealChoicesResult> {
  const actor = await requireAdmin();

  const parsed = guestIdSchema.safeParse(guestId);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invitado inválido." };
  }

  const { data: guest, error: guestError } = await adminClient
    .from("guests")
    .select("id, name")
    .eq("id", parsed.data)
    .eq("active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (guestError || !guest) {
    return { error: "No se encontró el invitado." };
  }

  const { error: deleteError } = await adminClient
    .from("guest_meal_choices")
    .delete()
    .eq("guest_id", parsed.data);

  if (deleteError) {
    return { error: "No se pudo borrar el menú. Intenta de nuevo." };
  }

  const { error: updateError } = await adminClient
    .from("guests")
    .update({
      is_vegetarian: null,
      vegetarian_attendees: 0,
    })
    .eq("id", parsed.data);

  if (updateError) {
    return { error: "Menú borrado pero no se pudo actualizar el invitado." };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "guest_meal_choices_cleared",
    entity: "guest_meal_choices",
    entityId: parsed.data,
    metadata: { guest_name: guest.name },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/invite");
  return { success: true };
}
