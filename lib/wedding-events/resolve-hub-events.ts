import "server-only";

import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

export type GuestHubEventScope = {
  weddingEventId: string;
  eventSlug: string;
  eventName: string;
  eventDate: string | null;
  eventTime: string | null;
};

function scopeFromRsvp(
  e: EventGuestRsvpState,
  eventContents: Record<string, InvitationContent>
): GuestHubEventScope {
  const content = eventContents[e.weddingEventId];
  return {
    weddingEventId: e.weddingEventId,
    eventSlug: e.eventSlug,
    eventName: e.eventName,
    eventDate: content?.wedding_date?.trim().slice(0, 10) ?? null,
    eventTime: content?.ceremony_time?.trim() ?? null,
  };
}

/** Eventos de boda visibles en el hub (bingo, galería) para este invitado. */
export async function resolveGuestHubEvents(
  eventRsvps: EventGuestRsvpState[],
  eventContents: Record<string, InvitationContent> = {}
): Promise<GuestHubEventScope[]> {
  if (isMultiEventWeddingEnabled()) {
    const invited = eventRsvps.filter((e) => e.invited);
    if (invited.length > 0) {
      return invited.map((e) => scopeFromRsvp(e, eventContents));
    }
  }

  const primary = await getPrimaryEvent();
  if (!primary) return [];

  const fallbackRsvp: EventGuestRsvpState = {
    weddingEventId: primary.id,
    eventSlug: primary.slug,
    eventName: primary.name,
    invited: true,
    rsvpStatus: "pending",
    numberOfAttendees: 0,
    vegetarianAttendees: 0,
    isVegetarian: null,
    maxAttendees: 1,
    confirmationNotes: null,
    attendsParty: null,
  };

  return [scopeFromRsvp(fallbackRsvp, eventContents)];
}
