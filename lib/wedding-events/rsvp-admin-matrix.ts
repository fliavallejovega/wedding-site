import type { InvitationStatus } from "@/types/database";
import {
  guestInvitedToEvent,
  getPrimaryEventId,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "@/lib/wedding-events/guest-invited";
import {
  resolveGuestAttendeeCount,
  resolveGuestRsvpStatus,
  computeRsvpDashboardStats,
  type GuestParticipationRsvpMap,
  type GuestForRsvpStats,
} from "@/lib/wedding-events/rsvp-dashboard";
import type { RsvpEventProgress } from "@/modules/admin/queries/rsvp-overview";

export type RsvpMatrixCell = {
  status: InvitationStatus;
  attendees: number;
  vegetarians: number;
  max: number;
};

type MatrixGuest = {
  id: string;
  invitation_status: string;
  number_of_attendees: number;
  max_attendees: number;
  is_vegetarian: boolean | null;
  vegetarian_attendees: number;
  attends_party?: boolean | null;
  confirmation_notes?: string | null;
  confirmed_at?: string | null;
  declined_at?: string | null;
};

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

/** Builds per-guest × per-event RSVP cells from data already loaded in memory. */
export function buildRsvpParticipationMatrix(
  guests: MatrixGuest[],
  eventsToShow: WeddingEventRef[],
  allActiveEvents: WeddingEventRef[],
  participationRsvp: GuestParticipationRsvpMap,
  participationInvited: GuestParticipationMap,
  maxAttendeesByGuestEvent: Record<string, Record<string, number>>,
  attendsPartyByParticipation: Record<string, Record<string, boolean | null>>
): {
  matrix: Record<string, Record<string, RsvpMatrixCell>>;
  attendsPartyByGuestId: Record<string, boolean | null>;
} {
  const primaryEventId = getPrimaryEventId(allActiveEvents);
  const resolveOpts = {
    activeEvents: allActiveEvents,
    participationInvited,
  };

  const matrix: Record<string, Record<string, RsvpMatrixCell>> = {};
  const attendsPartyByGuestId: Record<string, boolean | null> = {};

  if (primaryEventId) {
    for (const g of guests) {
      const fromPart = attendsPartyByParticipation[g.id]?.[primaryEventId];
      attendsPartyByGuestId[g.id] =
        fromPart !== undefined ? fromPart : (g.attends_party ?? null);
    }
  }

  for (const g of guests) {
    for (const ev of eventsToShow) {
      if (!guestInvitedToEvent(g.id, ev.id, participationInvited, primaryEventId)) {
        continue;
      }

      const status = resolveGuestRsvpStatus(
        g,
        ev.id,
        participationRsvp,
        primaryEventId,
        resolveOpts
      );

      const attendees =
        status === "confirmed"
          ? resolveGuestAttendeeCount(g, ev.id, participationRsvp, primaryEventId, resolveOpts)
          : 0;

      const max =
        maxAttendeesByGuestEvent[g.id]?.[ev.id] ?? g.max_attendees ?? 1;

      const vegetarians =
        status === "confirmed" && g.is_vegetarian === true
          ? 1
          : status === "confirmed"
            ? g.vegetarian_attendees
            : 0;

      if (!matrix[g.id]) matrix[g.id] = {};
      matrix[g.id][ev.id] = {
        status,
        attendees,
        vegetarians,
        max,
      };
    }
  }

  return { matrix, attendsPartyByGuestId };
}

type StatsGuest = MatrixGuest & {
  vegetarian_attendees: number;
};

/** Invitados confirmados con al menos un vegetariano en el grupo. */
export function countConfirmedVegetarians(
  guests: StatsGuest[],
  eventId: string,
  allActiveEvents: WeddingEventRef[],
  participationRsvp: GuestParticipationRsvpMap,
  participationInvited: GuestParticipationMap,
  primaryEventId: string | null
): number {
  const resolveOpts = {
    activeEvents: allActiveEvents,
    participationInvited,
  };

  return guests.filter((g) => {
    const status = resolveGuestRsvpStatus(
      g,
      eventId,
      participationRsvp,
      primaryEventId,
      resolveOpts
    );
    return (
      status === "confirmed" &&
      (g.is_vegetarian === true || (g.vegetarian_attendees ?? 0) > 0)
    );
  }).length;
}

/** Invitados confirmados que asisten a la fiesta (evento primario). */
export function countPartyAttendees(
  guests: StatsGuest[],
  eventId: string,
  allActiveEvents: WeddingEventRef[],
  participationRsvp: GuestParticipationRsvpMap,
  participationInvited: GuestParticipationMap,
  primaryEventId: string | null,
  attendsPartyByGuestId: Record<string, boolean | null>
): number {
  const resolveOpts = {
    activeEvents: allActiveEvents,
    participationInvited,
  };

  return guests.filter((g) => {
    const status = resolveGuestRsvpStatus(
      g,
      eventId,
      participationRsvp,
      primaryEventId,
      resolveOpts
    );
    if (status !== "confirmed") return false;
    const attends =
      g.id in attendsPartyByGuestId
        ? attendsPartyByGuestId[g.id]
        : (g.attends_party ?? null);
    return attends === true;
  }).length;
}

/** Per-event RSVP progress without extra DB round-trips. */
export function computeRsvpByEventProgress(
  guests: GuestForRsvpStats[],
  activeEvents: WeddingEventRef[],
  participationRsvp: GuestParticipationRsvpMap
): RsvpEventProgress[] {
  return activeEvents.map((ev) => {
    const stats = computeRsvpDashboardStats({
      guests,
      activeEvents,
      participationByGuest: participationRsvp,
      multiEvent: true,
      eventId: ev.id,
    });
    return {
      eventId: ev.id,
      eventName: ev.name,
      eventSlug: ev.slug,
      totalInvited: stats.totalInvited,
      confirmed: stats.confirmed,
      pending: stats.pending,
      declined: stats.declined,
      remaining: stats.pending,
      confirmedPct: pct(stats.confirmed, stats.totalInvited),
      remainingPct: pct(stats.pending, stats.totalInvited),
    };
  });
}

export type RecentConfirmation = {
  name: string;
  confirmedAt: string;
};

/** Invitados que confirmaron asistencia en las últimas N horas para un evento. */
export function getRecentConfirmations(
  guests: GuestForRsvpStats[],
  eventId: string,
  allActiveEvents: WeddingEventRef[],
  participationRsvp: GuestParticipationRsvpMap,
  participationInvited: GuestParticipationMap,
  primaryEventId: string | null,
  confirmedAtByGuestEvent: Record<string, Record<string, string | null>>,
  windowHours = 48
): RecentConfirmation[] {
  const cutoff = Date.now() - windowHours * 60 * 60 * 1000;
  const resolveOpts = {
    activeEvents: allActiveEvents,
    participationInvited,
  };

  const results: RecentConfirmation[] = [];

  for (const g of guests) {
    if (!guestInvitedToEvent(g.id, eventId, participationInvited, primaryEventId)) continue;

    const status = resolveGuestRsvpStatus(
      g,
      eventId,
      participationRsvp,
      primaryEventId,
      resolveOpts
    );
    if (status !== "confirmed") continue;

    const confirmedAt =
      confirmedAtByGuestEvent[g.id]?.[eventId] ??
      (eventId === primaryEventId ? (g.confirmed_at ?? null) : null);
    if (!confirmedAt) continue;

    const ts = new Date(confirmedAt).getTime();
    if (Number.isNaN(ts) || ts < cutoff) continue;

    results.push({ name: g.name, confirmedAt });
  }

  return results.sort(
    (a, b) => new Date(b.confirmedAt).getTime() - new Date(a.confirmedAt).getTime()
  );
}
