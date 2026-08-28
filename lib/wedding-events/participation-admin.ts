import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import type { GuestParticipationMap } from "@/lib/wedding-events/guest-invited";
import type { InvitationStatus } from "@/types/database";

export type ParticipationRsvpRow = {
  guest_id: string;
  wedding_event_id: string;
  invited: boolean;
  rsvp_status: InvitationStatus | null;
  number_of_attendees: number | null;
  max_attendees: number | null;
  attends_party: boolean | null;
  confirmed_at: string | null;
};

/** Admin-only participation map (bypasses RLS, same source as family groups). */
export async function fetchParticipationForAdmin(
  eventIds: string[]
): Promise<{
  participationByGuest: GuestParticipationMap;
  participationRsvpRows: ParticipationRsvpRow[];
}> {
  if (eventIds.length === 0) {
    return { participationByGuest: {}, participationRsvpRows: [] };
  }

  const { data: parts, error } = await adminClient
    .from("guest_event_participation")
    .select(
      "guest_id, wedding_event_id, invited, rsvp_status, number_of_attendees, max_attendees, attends_party, confirmed_at"
    )
    .in("wedding_event_id", eventIds);

  if (error) throw new Error(error.message);

  const participationByGuest: GuestParticipationMap = {};
  const participationRsvpRows: ParticipationRsvpRow[] = [];

  for (const p of parts ?? []) {
    if (!participationByGuest[p.guest_id]) {
      participationByGuest[p.guest_id] = {};
    }
    participationByGuest[p.guest_id][p.wedding_event_id] = {
      invited: Boolean(p.invited),
    };
    participationRsvpRows.push({
      guest_id: p.guest_id,
      wedding_event_id: p.wedding_event_id,
      invited: Boolean(p.invited),
      rsvp_status: (p.rsvp_status ?? null) as InvitationStatus | null,
      number_of_attendees: p.number_of_attendees ?? null,
      max_attendees: p.max_attendees ?? null,
      attends_party: (p.attends_party as boolean | null) ?? null,
      confirmed_at: (p.confirmed_at as string | null) ?? null,
    });
  }

  return { participationByGuest, participationRsvpRows };
}
