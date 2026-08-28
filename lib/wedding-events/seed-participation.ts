import { adminClient } from "@/lib/supabase/admin";
import { getPrimaryEvent, getWeddingEventsAdmin } from "./queries";

/** Default new/imported guests to primary (Religiosa) participation only. */
export async function seedPrimaryParticipationForGuest(
  guestId: string,
  maxAttendees: number
): Promise<void> {
  const primary = await getPrimaryEvent();
  if (!primary) return;

  await adminClient.from("guest_event_participation").upsert(
    {
      guest_id: guestId,
      wedding_event_id: primary.id,
      invited: true,
      max_attendees: maxAttendees,
      rsvp_status: "pending",
      number_of_attendees: 0,
    },
    { onConflict: "guest_id,wedding_event_id" }
  );
}

export async function seedPrimaryParticipationForGuests(
  guests: { id: string; max_attendees: number }[]
): Promise<void> {
  for (const g of guests) {
    await seedPrimaryParticipationForGuest(g.id, g.max_attendees ?? 1);
  }
}

/** Seed participation for imported guests on a specific event. */
export async function seedImportParticipationForGuests(
  guests: { id: string; max_attendees: number }[],
  targetEventId: string
): Promise<void> {
  const events = await getWeddingEventsAdmin();
  const target = events.find((e) => e.id === targetEventId);
  if (!target) return;

  const primary = events.find((e) => e.is_primary) ?? null;

  for (const g of guests) {
    const max = g.max_attendees ?? 1;

    await adminClient.from("guest_event_participation").upsert(
      {
        guest_id: g.id,
        wedding_event_id: target.id,
        invited: true,
        max_attendees: max,
        rsvp_status: "pending",
        number_of_attendees: 0,
      },
      { onConflict: "guest_id,wedding_event_id" }
    );

    if (primary && target.id !== primary.id) {
      await adminClient.from("guest_event_participation").upsert(
        {
          guest_id: g.id,
          wedding_event_id: primary.id,
          invited: false,
          max_attendees: max,
          rsvp_status: "pending",
          number_of_attendees: 0,
        },
        { onConflict: "guest_id,wedding_event_id" }
      );
    }
  }
}
