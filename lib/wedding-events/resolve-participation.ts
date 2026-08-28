import type { InvitationStatus } from "@/types/database";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import {
  isGuestExclusiveToEvent,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "./guest-invited";
import type { GuestEventParticipation, WeddingEvent } from "./types";

type GuestLegacyRsvp = {
  invitation_status: InvitationStatus;
  number_of_attendees: number;
  max_attendees: number;
  confirmation_notes: string | null;
};

/** Resolve RSVP fields for one event with dual-read fallback on primary. */
export function resolveParticipationRsvp(
  participation: GuestEventParticipation | null | undefined,
  primaryEvent: WeddingEvent | null,
  eventId: string,
  guestLegacy: GuestLegacyRsvp
): {
  invited: boolean;
  rsvp_status: InvitationStatus;
  number_of_attendees: number;
  max_attendees: number;
  confirmation_notes: string | null;
} {
  if (!isMultiEventWeddingEnabled()) {
    if (primaryEvent && eventId === primaryEvent.id) {
      return {
        invited: true,
        rsvp_status: guestLegacy.invitation_status,
        number_of_attendees: guestLegacy.number_of_attendees,
        max_attendees: guestLegacy.max_attendees,
        confirmation_notes: guestLegacy.confirmation_notes,
      };
    }
    return {
      invited: false,
      rsvp_status: "pending",
      number_of_attendees: 0,
      max_attendees: guestLegacy.max_attendees,
      confirmation_notes: null,
    };
  }

  if (participation) {
    const isPrimary = Boolean(primaryEvent && eventId === primaryEvent.id);
    const guestResponded =
      guestLegacy.invitation_status === "confirmed" ||
      guestLegacy.invitation_status === "declined";

    if (isPrimary && participation.rsvp_status === "pending" && guestResponded) {
      return {
        invited: participation.invited,
        rsvp_status: guestLegacy.invitation_status,
        number_of_attendees: guestLegacy.number_of_attendees,
        max_attendees: participation.max_attendees ?? guestLegacy.max_attendees,
        confirmation_notes: guestLegacy.confirmation_notes,
      };
    }

    return {
      invited: participation.invited,
      rsvp_status: participation.rsvp_status,
      number_of_attendees: participation.number_of_attendees,
      max_attendees: participation.max_attendees,
      confirmation_notes: participation.confirmation_notes,
    };
  }

  if (primaryEvent && eventId === primaryEvent.id) {
    return {
      invited: true,
      rsvp_status: guestLegacy.invitation_status,
      number_of_attendees: guestLegacy.number_of_attendees,
      max_attendees: guestLegacy.max_attendees,
      confirmation_notes: guestLegacy.confirmation_notes,
    };
  }

  return {
    invited: false,
    rsvp_status: "pending",
    number_of_attendees: 0,
    max_attendees: 1,
    confirmation_notes: null,
  };
}

type GuestLegacyRsvpWithDates = GuestLegacyRsvp & {
  confirmed_at: string | null;
  declined_at: string | null;
};

type ParticipationRsvpRow = {
  invited: boolean;
  rsvp_status: InvitationStatus;
  number_of_attendees: number;
  max_attendees: number;
  confirmation_notes: string | null;
  confirmed_at: string | null;
  declined_at: string | null;
};

type ParticipationAdminContext = {
  guestId: string;
  eventId: string;
  weddingEvents: WeddingEventRef[];
  participationByGuest: GuestParticipationMap;
  primaryEventId: string | null;
};

/**
 * Admin/event views: si el invitado confirmó vía /invite (tabla guests) pero
 * guest_event_participation quedó en pending, prioriza guests en evento primario.
 * En eventos no primarios (p. ej. civil exclusiva), mismo fallback si solo van a ese evento.
 */
export function resolveParticipationRsvpForAdmin(
  participation: ParticipationRsvpRow | null | undefined,
  isPrimaryEvent: boolean,
  guest: GuestLegacyRsvpWithDates,
  adminContext?: ParticipationAdminContext
): ParticipationRsvpRow & { invited: boolean } {
  if (participation && !participation.invited) {
    return {
      invited: false,
      rsvp_status: "pending",
      number_of_attendees: 0,
      max_attendees: guest.max_attendees,
      confirmation_notes: null,
      confirmed_at: null,
      declined_at: null,
    };
  }

  if (!participation) {
    if (!isPrimaryEvent) {
      return {
        invited: false,
        rsvp_status: "pending",
        number_of_attendees: 0,
        max_attendees: guest.max_attendees,
        confirmation_notes: null,
        confirmed_at: null,
        declined_at: null,
      };
    }
    return {
      invited: true,
      rsvp_status: guest.invitation_status,
      number_of_attendees: guest.number_of_attendees,
      max_attendees: guest.max_attendees,
      confirmation_notes: guest.confirmation_notes,
      confirmed_at: guest.confirmed_at,
      declined_at: guest.declined_at,
    };
  }

  const guestResponded =
    guest.invitation_status === "confirmed" || guest.invitation_status === "declined";

  const participationPending =
    participation.rsvp_status === "pending" || participation.rsvp_status == null;

  if (isPrimaryEvent && participationPending && guestResponded) {
    return {
      invited: true,
      rsvp_status: guest.invitation_status,
      number_of_attendees: guest.number_of_attendees,
      max_attendees: participation.max_attendees ?? guest.max_attendees,
      confirmation_notes: guest.confirmation_notes,
      confirmed_at: guest.confirmed_at,
      declined_at: guest.declined_at,
    };
  }

  if (
    !isPrimaryEvent &&
    participationPending &&
    guestResponded &&
    adminContext &&
    isGuestExclusiveToEvent(
      adminContext.guestId,
      adminContext.eventId,
      adminContext.weddingEvents,
      adminContext.participationByGuest,
      adminContext.primaryEventId
    )
  ) {
    return {
      invited: true,
      rsvp_status: guest.invitation_status,
      number_of_attendees: guest.number_of_attendees,
      max_attendees: participation.max_attendees ?? guest.max_attendees,
      confirmation_notes: guest.confirmation_notes,
      confirmed_at: guest.confirmed_at,
      declined_at: guest.declined_at,
    };
  }

  return {
    invited: true,
    rsvp_status: participation.rsvp_status,
    number_of_attendees: participation.number_of_attendees,
    max_attendees: participation.max_attendees,
    confirmation_notes: participation.confirmation_notes,
    confirmed_at: participation.confirmed_at,
    declined_at: participation.declined_at,
  };
}

/** Events where guest is invited (for /invite). */
export function filterInvitedParticipations<
  T extends { invited: boolean; wedding_events?: { sort_order: number } | null },
>(rows: T[]): T[] {
  return rows
    .filter((r) => r.invited)
    .sort((a, b) => (a.wedding_events?.sort_order ?? 0) - (b.wedding_events?.sort_order ?? 0));
}
