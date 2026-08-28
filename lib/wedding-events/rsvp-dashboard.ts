import type { InvitationStatus } from "@/types/database";
import {
  filterGuestsInvitedToAnyEvent,
  type GuestForStats,
  type WeddingEventRef,
} from "./guest-stats";
import {
  guestInvitedToEvent,
  listGuestsForEvent,
  isGuestExclusiveToEvent,
  type GuestParticipationMap,
  type WeddingEventRef as EventRef,
} from "./guest-invited";
import { resolveParticipationRsvpForAdmin } from "./resolve-participation";

export type GuestParticipationRsvpMap = Record<
  string,
  Record<string, { invited: boolean; rsvp_status?: InvitationStatus; number_of_attendees?: number }>
>;

export type RsvpGuestSummary = {
  id: string;
  name: string;
  username: string | null;
  family_group: string | null;
  approval_status: string;
  rsvp_status: InvitationStatus;
};

export type RsvpDashboardStats = {
  totalInvited: number;
  confirmed: number;
  pending: number;
  declined: number;
  totalAttendees: number;
  pendingGuests: RsvpGuestSummary[];
  declinedGuests: RsvpGuestSummary[];
};

export type GuestForRsvpStats = GuestForStats & {
  name: string;
  username: string | null;
  invitation_status: string;
  number_of_attendees: number;
  max_attendees?: number;
  confirmation_notes?: string | null;
  confirmed_at?: string | null;
  declined_at?: string | null;
};

function getPrimaryEventId(weddingEvents: WeddingEventRef[]): string | null {
  const primary = weddingEvents.find((e) => e.is_primary) ?? weddingEvents[0];
  return primary?.id ?? null;
}

function guestHasResponded(invitationStatus: string): boolean {
  return invitationStatus === "confirmed" || invitationStatus === "declined";
}

/** RSVP del invitado para un evento (participación o legacy en evento primario / civil exclusiva). */
export function resolveGuestRsvpStatus(
  guest: {
    id: string;
    invitation_status: string;
    number_of_attendees: number;
    max_attendees?: number;
    confirmation_notes?: string | null;
    confirmed_at?: string | null;
    declined_at?: string | null;
  },
  eventId: string,
  participation: GuestParticipationRsvpMap,
  primaryEventId: string | null,
  opts?: {
    activeEvents?: EventRef[];
    participationInvited?: GuestParticipationMap;
  }
): InvitationStatus {
  const row = participation[guest.id]?.[eventId];
  const isPrimary = primaryEventId != null && eventId === primaryEventId;

  const resolved = resolveParticipationRsvpForAdmin(
    row
      ? {
          invited: row.invited !== false,
          rsvp_status: (row.rsvp_status ?? "pending") as InvitationStatus,
          number_of_attendees: row.number_of_attendees ?? guest.number_of_attendees,
          max_attendees: guest.max_attendees ?? 1,
          confirmation_notes: null,
          confirmed_at: null,
          declined_at: null,
        }
      : null,
    isPrimary,
    {
      invitation_status: guest.invitation_status as InvitationStatus,
      number_of_attendees: guest.number_of_attendees,
      max_attendees: guest.max_attendees ?? 1,
      confirmation_notes: guest.confirmation_notes ?? null,
      confirmed_at: guest.confirmed_at ?? null,
      declined_at: guest.declined_at ?? null,
    },
    opts?.activeEvents && opts?.participationInvited
      ? {
          guestId: guest.id,
          eventId,
          weddingEvents: opts.activeEvents,
          participationByGuest: opts.participationInvited,
          primaryEventId,
        }
      : undefined
  );

  return resolved.rsvp_status;
}

export function resolveGuestAttendeeCount(
  guest: {
    id: string;
    invitation_status: string;
    number_of_attendees: number;
    max_attendees?: number;
    confirmation_notes?: string | null;
    confirmed_at?: string | null;
    declined_at?: string | null;
  },
  eventId: string,
  participation: GuestParticipationRsvpMap,
  primaryEventId: string | null,
  opts?: {
    activeEvents?: EventRef[];
    participationInvited?: GuestParticipationMap;
  }
): number {
  const status = resolveGuestRsvpStatus(
    {
      ...guest,
      max_attendees: guest.max_attendees ?? 1,
    },
    eventId,
    participation,
    primaryEventId,
    opts
  );
  if (status !== "confirmed") return 0;

  const row = participation[guest.id]?.[eventId];
  const rowPending = row?.rsvp_status == null || row.rsvp_status === "pending";

  if (rowPending && guestHasResponded(guest.invitation_status)) {
    return guest.number_of_attendees ?? 0;
  }

  if (row?.number_of_attendees != null) {
    return row.number_of_attendees;
  }
  return guest.number_of_attendees ?? 0;
}

function attendeeCountForGuest(
  guest: GuestForRsvpStats,
  status: InvitationStatus,
  eventId: string | null,
  participation: GuestParticipationRsvpMap,
  primaryEventId: string | null
): number {
  if (status !== "confirmed") return 0;
  if (eventId) {
    return resolveGuestAttendeeCount(guest, eventId, participation, primaryEventId);
  }
  return guest.number_of_attendees ?? 0;
}

function participationInvitedMap(
  participation: GuestParticipationRsvpMap
): GuestParticipationMap {
  const map: GuestParticipationMap = {};
  for (const [guestId, events] of Object.entries(participation)) {
    map[guestId] = {};
    for (const [eventId, row] of Object.entries(events)) {
      map[guestId][eventId] = { invited: row.invited !== false };
    }
  }
  return map;
}

function listGuestsForEventRsvpStats<T extends { id: string }>(
  guests: T[],
  eventId: string,
  weddingEvents: EventRef[],
  participation: GuestParticipationMap
): T[] {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  const base = listGuestsForEvent(guests, eventId, weddingEvents, participation);

  if (!primaryEventId || eventId !== primaryEventId) {
    return base;
  }

  // Excluir invitados exclusivos de otro evento (p. ej. solo civil) del KPI del primario.
  return base.filter(
    (g) =>
      !weddingEvents.some(
        (ev) =>
          ev.id !== primaryEventId &&
          isGuestExclusiveToEvent(g.id, ev.id, weddingEvents, participation, primaryEventId)
      )
  );
}

export function computeRsvpDashboardStats({
  guests,
  activeEvents,
  participationByGuest,
  multiEvent,
  eventId,
}: {
  guests: GuestForRsvpStats[];
  activeEvents: WeddingEventRef[];
  participationByGuest: GuestParticipationRsvpMap;
  multiEvent: boolean;
  /** Si se define, RSVP de ese evento; si no, primario o legacy global. */
  eventId?: string;
}): RsvpDashboardStats {
  const primaryEventId = getPrimaryEventId(activeEvents);
  const targetEventId =
    eventId ?? (multiEvent && primaryEventId ? primaryEventId : null);
  const invitedMap = participationInvitedMap(participationByGuest);
  const resolveOpts = {
    activeEvents,
    participationInvited: invitedMap,
  };

  const scopedGuests =
    multiEvent && activeEvents.length > 0
      ? targetEventId
        ? listGuestsForEventRsvpStats(guests, targetEventId, activeEvents, invitedMap)
        : filterGuestsInvitedToAnyEvent(guests, activeEvents, invitedMap)
      : guests;

  const summaries: RsvpGuestSummary[] = scopedGuests.map((g) => {
    const rsvp_status =
      targetEventId != null
        ? resolveGuestRsvpStatus(
            g,
            targetEventId,
            participationByGuest,
            primaryEventId,
            resolveOpts
          )
        : (g.invitation_status as InvitationStatus);
    return {
      id: g.id,
      name: g.name,
      username: g.username,
      family_group: g.family_group,
      approval_status: g.approval_status,
      rsvp_status,
    };
  });

  const confirmed = summaries.filter((s) => s.rsvp_status === "confirmed");
  const pending = summaries.filter((s) => s.rsvp_status === "pending");
  const declined = summaries.filter((s) => s.rsvp_status === "declined");

  const totalAttendees = scopedGuests.reduce((sum, g) => {
    const status =
      targetEventId != null
        ? resolveGuestRsvpStatus(
            g,
            targetEventId,
            participationByGuest,
            primaryEventId,
            resolveOpts
          )
        : (g.invitation_status as InvitationStatus);
    return (
      sum +
      attendeeCountForGuest(g, status, targetEventId, participationByGuest, primaryEventId)
    );
  }, 0);

  const sortByName = (a: RsvpGuestSummary, b: RsvpGuestSummary) =>
    a.name.localeCompare(b.name, "es");

  return {
    totalInvited: scopedGuests.length,
    confirmed: confirmed.length,
    pending: pending.length,
    declined: declined.length,
    totalAttendees,
    pendingGuests: [...pending].sort(sortByName),
    declinedGuests: [...declined].sort(sortByName),
  };
}

/** Compat: mapa de participación mínimo → mapa con RSVP. */
export function extendParticipationMap(
  base: GuestParticipationMap,
  rows: {
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
    rsvp_status?: InvitationStatus | null;
    number_of_attendees?: number | null;
  }[]
): GuestParticipationRsvpMap {
  const map: GuestParticipationRsvpMap = {};
  for (const p of rows) {
    if (!map[p.guest_id]) map[p.guest_id] = {};
    map[p.guest_id][p.wedding_event_id] = {
      invited: p.invited,
      rsvp_status: (p.rsvp_status as InvitationStatus | undefined) ?? undefined,
      number_of_attendees: p.number_of_attendees ?? undefined,
    };
  }
  for (const [guestId, events] of Object.entries(base)) {
    if (!map[guestId]) map[guestId] = {};
    for (const [eventId, row] of Object.entries(events)) {
      if (!map[guestId][eventId]) {
        map[guestId][eventId] = { invited: row.invited };
      }
    }
  }
  return map;
}
