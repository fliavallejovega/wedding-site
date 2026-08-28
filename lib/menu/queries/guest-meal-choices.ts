import { createClient } from "@/lib/supabase/server";
import type { GuestMealChoiceRow } from "@/lib/menu/types";

const MEAL_CHOICE_SELECT =
  "id, guest_id, wedding_event_id, attendee_slot, is_vegetarian, entrada_diet, entrada_option, principal_diet, principal_option, postre_diet, postre_option";

export async function fetchGuestMealChoicesForGuest(
  guestId: string,
  weddingEventId?: string
): Promise<GuestMealChoiceRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("guest_meal_choices")
    .select(MEAL_CHOICE_SELECT)
    .eq("guest_id", guestId);
  if (weddingEventId) query = query.eq("wedding_event_id", weddingEventId);
  const { data, error } = await query.order("attendee_slot");

  if (error) throw error;
  return (data ?? []) as GuestMealChoiceRow[];
}

export async function fetchGuestMealChoicesForGuests(
  guestIds: string[],
  weddingEventId?: string
): Promise<GuestMealChoiceRow[]> {
  if (guestIds.length === 0) return [];
  const supabase = await createClient();
  let query = supabase
    .from("guest_meal_choices")
    .select(MEAL_CHOICE_SELECT)
    .in("guest_id", guestIds);
  if (weddingEventId) query = query.eq("wedding_event_id", weddingEventId);
  const { data, error } = await query.order("guest_id").order("attendee_slot");

  if (error) throw error;
  return (data ?? []) as GuestMealChoiceRow[];
}
