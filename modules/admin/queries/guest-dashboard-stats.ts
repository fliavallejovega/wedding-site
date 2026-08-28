import type { GuestParticipationMap } from "@/lib/wedding-events/guest-invited";
import type { InvitationStatus } from "@/types/database";
import {
  computeEventStats,
  computeGuestKpis,
  filterGuestsInvitedToAnyEvent,
  type GuestForStats,
  type WeddingEventRef,
} from "@/lib/wedding-events/guest-stats";
import {
  computeRsvpDashboardStats,
  extendParticipationMap,
  type GuestParticipationRsvpMap,
  type RsvpDashboardStats,
} from "@/lib/wedding-events/rsvp-dashboard";
import { computeRsvpByEventProgress } from "@/lib/wedding-events/rsvp-admin-matrix";
import type { RsvpEventProgress } from "@/modules/admin/queries/rsvp-overview";

export type GuestDashboardStats = {
  general: ReturnType<typeof computeGuestKpis>;
  rsvp: RsvpDashboardStats;
  rsvpByEvent: RsvpEventProgress[];
  eventStats: ReturnType<typeof computeEventStats>["eventStats"];
  bothEventsCount: number;
  uniqueGuestTotal: number;
  multiEvent: boolean;
};

export async function buildGuestDashboardStats({
  guests,
  invitationTypes,
  activeEvents,
  participationByGuest,
  participationRsvpRows,
  multiEvent,
}: {
  guests: GuestForStats[];
  invitationTypes: { id: string; slug: string; name: string }[];
  activeEvents: WeddingEventRef[];
  participationByGuest: GuestParticipationMap;
  participationRsvpRows?: {
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
    rsvp_status?: InvitationStatus | null;
    number_of_attendees?: number | null;
  }[];
  multiEvent: boolean;
}): Promise<GuestDashboardStats> {
  const typeMap = Object.fromEntries(
    invitationTypes.map((t) => [t.id, { name: t.name, slug: t.slug }])
  );

  const generalGuests =
    multiEvent && activeEvents.length > 0
      ? filterGuestsInvitedToAnyEvent(guests, activeEvents, participationByGuest)
      : guests;

  const { eventStats, bothEventsCount, uniqueGuestTotal } =
    multiEvent && activeEvents.length > 0
      ? computeEventStats(guests, activeEvents, participationByGuest)
      : { eventStats: [], bothEventsCount: 0, uniqueGuestTotal: generalGuests.length };

  const totalFromEvents =
    multiEvent && eventStats.length > 0 ? uniqueGuestTotal : generalGuests.length;

  const participationRsvp: GuestParticipationRsvpMap = participationRsvpRows
    ? extendParticipationMap(participationByGuest, participationRsvpRows)
    : extendParticipationMap(participationByGuest, []);

  const rsvpGuests = generalGuests.map((g) => ({
    id: g.id,
    name: g.name,
    username: g.username ?? null,
    side: g.side,
    approval_status: g.approval_status,
    invitation_type_id: g.invitation_type_id,
    family_group: g.family_group,
    invitation_status: g.invitation_status ?? "pending",
    number_of_attendees: g.number_of_attendees ?? 0,
    max_attendees: g.max_attendees ?? 1,
    confirmation_notes: g.confirmation_notes ?? null,
    confirmed_at: g.confirmed_at ?? null,
    declined_at: g.declined_at ?? null,
  }));

  const rsvp = computeRsvpDashboardStats({
    guests: rsvpGuests,
    activeEvents,
    participationByGuest: participationRsvp,
    multiEvent,
  });

  const rsvpByEvent: RsvpEventProgress[] =
    multiEvent && activeEvents.length > 0
      ? computeRsvpByEventProgress(rsvpGuests, activeEvents, participationRsvp)
      : [];

  return {
    general: computeGuestKpis(
      generalGuests,
      invitationTypes,
      typeMap,
      totalFromEvents
    ),
    rsvp,
    rsvpByEvent,
    eventStats,
    bothEventsCount,
    uniqueGuestTotal,
    multiEvent: multiEvent && activeEvents.length > 0,
  };
}
