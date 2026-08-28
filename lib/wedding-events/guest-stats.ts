import {
  guestInvitedToEvent,
  getPrimaryEventId,
  listGuestsInvitedToAllEvents,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "./guest-invited";

export type { WeddingEventRef };

export type GuestForStats = {
  id: string;
  name: string;
  username?: string | null;
  side: string | null;
  approval_status: string;
  invitation_type_id: string | null;
  family_group: string | null;
  invitation_status?: string;
  number_of_attendees?: number;
  max_attendees?: number;
  confirmation_notes?: string | null;
  confirmed_at?: string | null;
  declined_at?: string | null;
};

/** Guests invited to at least one active event (same rules as the event KPI row). */
export function filterGuestsInvitedToAnyEvent<T extends { id: string }>(
  guests: T[],
  weddingEvents: WeddingEventRef[],
  participationByGuest: GuestParticipationMap
): T[] {
  if (weddingEvents.length === 0) return guests;

  const primaryEventId = getPrimaryEventId(weddingEvents);
  return guests.filter((g) =>
    weddingEvents.some((ev) =>
      guestInvitedToEvent(g.id, ev.id, participationByGuest, primaryEventId)
    )
  );
}

/** Scope guests to the active event filter (religious, civil, both, or any). */
export function scopeGuestsByEventFilter<T extends { id: string }>(
  guests: T[],
  eventFilter: string | undefined,
  weddingEvents: WeddingEventRef[],
  participationByGuest: GuestParticipationMap
): T[] {
  if (weddingEvents.length === 0) return guests;

  const primaryEventId = getPrimaryEventId(weddingEvents);

  if (!eventFilter || eventFilter === "all") {
    return filterGuestsInvitedToAnyEvent(guests, weddingEvents, participationByGuest);
  }

  if (eventFilter === "both" && weddingEvents.length >= 2) {
    return listGuestsInvitedToAllEvents(guests, weddingEvents, participationByGuest);
  }

  const ev = weddingEvents.find((e) => e.slug === eventFilter);
  if (!ev) return filterGuestsInvitedToAnyEvent(guests, weddingEvents, participationByGuest);

  return guests.filter((g) =>
    guestInvitedToEvent(g.id, ev.id, participationByGuest, primaryEventId)
  );
}

/** Guests invited to a single event (includes overlap with other events). */
export function countGuestsInvitedToEvent<T extends { id: string }>(
  guests: T[],
  eventId: string,
  weddingEvents: WeddingEventRef[],
  participationByGuest: GuestParticipationMap
): number {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  return guests.filter((g) =>
    guestInvitedToEvent(g.id, eventId, participationByGuest, primaryEventId)
  ).length;
}

/** Unique guests across all active events: sum(per-event) − overlap (ambas bodas). */
export function computeUnionTotalFromEvents(
  eventStats: { count: number }[],
  bothEventsCount: number
): number {
  if (eventStats.length === 0) return 0;
  const sum = eventStats.reduce((acc, ev) => acc + ev.count, 0);
  if (eventStats.length < 2) return sum;
  return sum - bothEventsCount;
}

export function computeGuestKpis(
  guests: GuestForStats[],
  invitationTypes: { id: string; slug: string; name: string }[],
  typeMap: Record<string, { name: string; slug: string }>,
  total?: number
) {
  const typeCountsBySlug: Record<string, number> = {};
  for (const g of guests) {
    if (!g.invitation_type_id) continue;
    const slug = typeMap[g.invitation_type_id]?.slug;
    if (slug) typeCountsBySlug[slug] = (typeCountsBySlug[slug] ?? 0) + 1;
  }

  return {
    total: total ?? guests.length,
    pending: guests.filter((g) => g.approval_status === "pending").length,
    approved: guests.filter((g) => g.approval_status === "approved").length,
    rejected: guests.filter((g) => g.approval_status === "rejected").length,
    novio: guests.filter((g) => g.side === "novio").length,
    novia: guests.filter((g) => g.side === "novia").length,
    familyGroupCount: new Set(guests.map((g) => g.family_group).filter(Boolean)).size,
    typeStatEntries: invitationTypes
      .filter((t) => (typeCountsBySlug[t.slug] ?? 0) > 0)
      .map((t) => ({
        label: t.name,
        value: typeCountsBySlug[t.slug] ?? 0,
      })),
  };
}

export function computeEventStats(
  guests: { id: string }[],
  activeEvents: WeddingEventRef[],
  participationByGuest: GuestParticipationMap
) {
  const bothGuests =
    activeEvents.length >= 2
      ? listGuestsInvitedToAllEvents(guests, activeEvents, participationByGuest)
      : [];
  const bothEventsCount = bothGuests.length;

  const eventStats = activeEvents.map((ev) => ({
    slug: ev.slug,
    name: ev.name,
    count: countGuestsInvitedToEvent(guests, ev.id, activeEvents, participationByGuest),
  }));

  const uniqueGuestTotal = computeUnionTotalFromEvents(eventStats, bothEventsCount);

  return {
    eventStats,
    bothEventsCount,
    uniqueGuestTotal,
  };
}
