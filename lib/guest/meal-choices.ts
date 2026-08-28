import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { GuestMealChoiceInput } from "@/lib/menu/types";
import { deriveIsVegetarianFromMealChoice } from "@/lib/menu/types";

type Db = SupabaseClient<Database>;

export async function upsertGuestMealChoices(
  supabase: Db,
  guestId: string,
  choices: GuestMealChoiceInput[],
  weddingEventId: string
): Promise<{ error: string } | { success: true }> {
  const { error: deleteError } = await supabase
    .from("guest_meal_choices")
    .delete()
    .eq("guest_id", guestId)
    .eq("wedding_event_id", weddingEventId);

  if (deleteError) return { error: "Error al guardar el menú. Intenta de nuevo." };

  if (choices.length === 0) return { success: true };

  const now = new Date().toISOString();
  const rows = choices.map((c) => ({
    guest_id: guestId,
    wedding_event_id: weddingEventId,
    attendee_slot: c.attendee_slot,
    is_vegetarian: deriveIsVegetarianFromMealChoice(c),
    entrada_diet: c.entrada_diet,
    entrada_option: c.entrada_option,
    principal_diet: c.principal_diet,
    principal_option: c.principal_option,
    postre_diet: c.postre_diet,
    postre_option: c.postre_option,
    updated_at: now,
  }));

  const { error: insertError } = await supabase.from("guest_meal_choices").insert(rows);
  if (insertError) return { error: "Error al guardar el menú. Intenta de nuevo." };

  return { success: true };
}

export async function deleteGuestMealChoices(
  supabase: Db,
  guestId: string,
  weddingEventId?: string
): Promise<void> {
  let query = supabase.from("guest_meal_choices").delete().eq("guest_id", guestId);
  if (weddingEventId) query = query.eq("wedding_event_id", weddingEventId);
  await query;
}

export function countVegetariansFromMealChoices(choices: GuestMealChoiceInput[]): number {
  return choices.filter((c) => deriveIsVegetarianFromMealChoice(c)).length;
}
