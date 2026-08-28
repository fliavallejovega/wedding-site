export type GuestParticipationMap = Record<
  string,
  Record<string, { invited: boolean }>
>;

export type WeddingEventRef = {
  id: string;
  slug: string;
  name: string;
  is_primary?: boolean;
};

export type GuestEventMembership = {
  invitedEventIds: string[];
  labels: string[];
};

export function getPrimaryEventId(
  weddingEvents: WeddingEventRef[]
): string | null {
  const primary = weddingEvents.find((e) => e.is_primary) ?? weddingEvents[0];
  return primary?.id ?? null;
}

/**
 * Whether a guest is invited to an event.
 *
 * Fuente de verdad: `guest_event_participation.invited` por evento, sobre invitados
 * con `deleted_at IS NULL`. Dual-read solo si no hay fila: invitado al evento primario
 * (Religiosa). Una fila explícita `invited=false` nunca hace fallback.
 */
export function guestInvitedToEvent(
  guestId: string,
  eventId: string,
  participation: GuestParticipationMap,
  primaryEventId?: string | null
): boolean {
  const row = participation[guestId]?.[eventId];
  if (row !== undefined) return row.invited === true;
  if (primaryEventId && eventId === primaryEventId) return true;
  return false;
}

export function getGuestEventMembership(
  guestId: string,
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap
): GuestEventMembership {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  const invitedEventIds = weddingEvents
    .filter((ev) => guestInvitedToEvent(guestId, ev.id, participation, primaryEventId))
    .map((ev) => ev.id);

  return {
    invitedEventIds,
    labels: weddingEvents
      .filter((ev) => invitedEventIds.includes(ev.id))
      .map((ev) => ev.name),
  };
}

export function listGuestsForEvent<T extends { id: string }>(
  guests: T[],
  eventId: string,
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap
): T[] {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  return guests.filter((g) =>
    guestInvitedToEvent(g.id, eventId, participation, primaryEventId)
  );
}

export function listGuestsInvitedToAllEvents<T extends { id: string }>(
  guests: T[],
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap
): T[] {
  if (weddingEvents.length < 2) return [];
  const primaryEventId = getPrimaryEventId(weddingEvents);
  const eventIds = weddingEvents.map((e) => e.id);
  return guests.filter((g) =>
    eventIds.every((eid) =>
      guestInvitedToEvent(g.id, eid, participation, primaryEventId)
    )
  );
}

export function listGuestsExclusiveToEvent<T extends { id: string }>(
  guests: T[],
  eventId: string,
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap
): T[] {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  return guests.filter((g) => {
    if (!guestInvitedToEvent(g.id, eventId, participation, primaryEventId)) return false;
    return weddingEvents.every(
      (ev) =>
        ev.id === eventId ||
        !guestInvitedToEvent(g.id, ev.id, participation, primaryEventId)
    );
  });
}

/** True when the guest is invited only to this event (e.g. solo boda civil). */
export function isGuestExclusiveToEvent(
  guestId: string,
  eventId: string,
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap,
  primaryEventId?: string | null
): boolean {
  const primary = primaryEventId ?? getPrimaryEventId(weddingEvents);
  if (!guestInvitedToEvent(guestId, eventId, participation, primary)) return false;
  return weddingEvents.every(
    (ev) =>
      ev.id === eventId || !guestInvitedToEvent(guestId, ev.id, participation, primary)
  );
}

/** Guests in sourceEvent not yet invited to targetEvent (e.g. Religiosa → Civil). */
export function listAddCandidates<T extends { id: string }>(
  guests: T[],
  sourceEventId: string,
  targetEventId: string,
  participation: GuestParticipationMap,
  primaryEventId?: string | null
): T[] {
  const primary = primaryEventId ?? null;
  return guests.filter(
    (g) =>
      guestInvitedToEvent(g.id, sourceEventId, participation, primary) &&
      !guestInvitedToEvent(g.id, targetEventId, participation, primary)
  );
}
