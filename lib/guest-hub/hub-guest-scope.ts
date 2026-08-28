import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { FamilyGroupRsvp, FamilyMemberRsvp } from "@/lib/family-groups/types";
import type { InvitationTypeSlug } from "@/types/database";
import { resolveFamilyMembersForEventRsvp } from "@/lib/family-groups/resolve-family-event-members";

export type HubGuestScope = {
  primaryEventId: string | null;
  civilEventId: string | null;
  isCivilOnly: boolean;
  isDualEvent: boolean;
  civilRsvpPending: boolean;
  /** Tipo B en religiosa: falta responder si asiste a la fiesta. */
  partyRsvpPending: boolean;
};

export function getInvitedEvents(eventRsvps: EventGuestRsvpState[]): EventGuestRsvpState[] {
  return eventRsvps.filter((e) => e.invited);
}

export function isDualEventGuest(eventRsvps: EventGuestRsvpState[]): boolean {
  return getInvitedEvents(eventRsvps).length >= 2;
}

export function isCivilOnlyGuest(
  eventRsvps: EventGuestRsvpState[],
  primaryEventId: string | null
): boolean {
  const invited = getInvitedEvents(eventRsvps);
  if (invited.length !== 1 || !primaryEventId) return false;
  return invited[0]!.weddingEventId !== primaryEventId;
}

export function getNonPrimaryInvitedEvent(
  eventRsvps: EventGuestRsvpState[],
  primaryEventId: string | null
): EventGuestRsvpState | null {
  if (!primaryEventId) return null;
  return getInvitedEvents(eventRsvps).find((e) => e.weddingEventId !== primaryEventId) ?? null;
}

function memberEventRsvpPending(
  member: FamilyMemberRsvp,
  weddingEventId: string
): boolean {
  const access = member.eventAccess.find((e) => e.weddingEventId === weddingEventId);
  return !access || access.rsvpStatus === "pending";
}

export function hasPendingCivilRsvp(
  eventRsvps: EventGuestRsvpState[],
  primaryEventId: string | null,
  familyGroup: FamilyGroupRsvp | null = null
): boolean {
  if (!isDualEventGuest(eventRsvps) || !primaryEventId) return false;
  const religious = eventRsvps.find(
    (e) => e.invited && e.weddingEventId === primaryEventId
  );
  if (!religious || religious.rsvpStatus !== "confirmed") return false;
  const civil = getNonPrimaryInvitedEvent(eventRsvps, primaryEventId);
  if (!civil) return false;

  if (familyGroup && familyGroup.isPrimaryViewer && familyGroup.members.length > 1) {
    const members = resolveFamilyMembersForEventRsvp(
      familyGroup,
      civil.weddingEventId,
      primaryEventId
    );
    return members.some((m) => memberEventRsvpPending(m, civil.weddingEventId));
  }

  return civil.rsvpStatus === "pending";
}

/** Oculta copy de mesa (kicker, pending, asientos) en contexto civil. */
export function shouldHideMesaCopy(
  hubGuestScope: HubGuestScope,
  activeEventId: string
): boolean {
  if (hubGuestScope.isCivilOnly) return true;
  if (hubGuestScope.primaryEventId && activeEventId !== hubGuestScope.primaryEventId) {
    return true;
  }
  return false;
}

export function tableTabLabelForContext(
  hubGuestScope: HubGuestScope,
  activeEventId: string
): string {
  return shouldHideMesaCopy(hubGuestScope, activeEventId) ? "Grupo" : "Mesa Y Grupo";
}

export function hasPendingPartyRsvp(
  eventRsvps: EventGuestRsvpState[],
  primaryEventId: string | null,
  inviteTypeSlug: InvitationTypeSlug,
  attendsPartyLegacy: boolean | null = null
): boolean {
  if (inviteTypeSlug !== "invitation_type_b" || !primaryEventId) return false;

  const religious = eventRsvps.find(
    (e) => e.invited && e.weddingEventId === primaryEventId
  );
  if (!religious || religious.rsvpStatus !== "confirmed") return false;

  const attendsParty = religious.attendsParty ?? attendsPartyLegacy ?? null;
  return attendsParty === null;
}

export function buildHubGuestScope(
  eventRsvps: EventGuestRsvpState[],
  primaryEventId: string | null,
  familyGroup: FamilyGroupRsvp | null = null,
  inviteTypeSlug: InvitationTypeSlug = "invitation_type_a",
  attendsPartyLegacy: boolean | null = null
): HubGuestScope {
  const civil = getNonPrimaryInvitedEvent(eventRsvps, primaryEventId);
  const isCivilOnly = isCivilOnlyGuest(eventRsvps, primaryEventId);
  const isDualEvent = isDualEventGuest(eventRsvps);

  return {
    primaryEventId,
    civilEventId: civil?.weddingEventId ?? null,
    isCivilOnly,
    isDualEvent,
    civilRsvpPending: hasPendingCivilRsvp(eventRsvps, primaryEventId, familyGroup),
    partyRsvpPending: hasPendingPartyRsvp(
      eventRsvps,
      primaryEventId,
      inviteTypeSlug,
      attendsPartyLegacy
    ),
  };
}
