import type { InvitationStatus } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryEvent } from "./queries";

type GuestRsvpSyncPayload = {
  invitation_status: InvitationStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  /** Omit to leave the existing value untouched (e.g. family-group RSVP, which doesn't ask this). */
  attends_party?: boolean | null;
  confirmation_notes: string | null;
  confirmed_at: string | null;
  declined_at: string | null;
  max_attendees: number;
};

/** Tras RSVP legacy en guests, reflejar en participación del evento primario. */
export async function syncGuestLegacyToPrimaryParticipation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  guestId: string,
  payload: GuestRsvpSyncPayload
): Promise<{ error: string } | { success: true }> {
  const primary = await getPrimaryEvent();
  if (!primary) return { success: true };

  const participationPayload = {
    rsvp_status: payload.invitation_status,
    number_of_attendees: payload.number_of_attendees,
    vegetarian_attendees: payload.vegetarian_attendees,
    is_vegetarian: payload.is_vegetarian,
    ...(payload.attends_party !== undefined ? { attends_party: payload.attends_party } : {}),
    confirmation_notes: payload.confirmation_notes,
    confirmed_at: payload.confirmed_at,
    declined_at: payload.declined_at,
    max_attendees: payload.max_attendees,
  };

  const { data: existing, error: selectError } = await supabase
    .from("guest_event_participation")
    .select("id")
    .eq("guest_id", guestId)
    .eq("wedding_event_id", primary.id)
    .maybeSingle();

  if (selectError) return { error: "Error al sincronizar RSVP del evento." };

  if (existing) {
    const { error } = await supabase
      .from("guest_event_participation")
      .update(participationPayload)
      .eq("id", existing.id);
    if (error) return { error: "Error al sincronizar RSVP del evento." };
    return { success: true };
  }

  const { error: insertError } = await supabase.from("guest_event_participation").insert({
    guest_id: guestId,
    wedding_event_id: primary.id,
    invited: true,
    ...participationPayload,
  });

  if (insertError) return { error: "Error al sincronizar RSVP del evento." };
  return { success: true };
}

/** After participation update, sync primary event row to legacy guests columns. */
export async function syncPrimaryParticipationToGuestLegacy(guestId: string) {
  const primary = await getPrimaryEvent();
  if (!primary) return;

  const supabase = await createClient();
  const { data: part } = await supabase
    .from("guest_event_participation")
    .select("rsvp_status, number_of_attendees, vegetarian_attendees, is_vegetarian, attends_party, confirmation_notes, confirmed_at, declined_at")
    .eq("guest_id", guestId)
    .eq("wedding_event_id", primary.id)
    .maybeSingle();

  if (!part) return;

  await supabase
    .from("guests")
    .update({
      invitation_status: part.rsvp_status as InvitationStatus,
      number_of_attendees: part.number_of_attendees,
      vegetarian_attendees: part.vegetarian_attendees ?? 0,
      is_vegetarian: part.is_vegetarian ?? null,
      attends_party: part.attends_party ?? null,
      confirmation_notes: part.confirmation_notes,
      confirmed_at: part.confirmed_at,
      declined_at: part.declined_at,
    })
    .eq("id", guestId);
}
