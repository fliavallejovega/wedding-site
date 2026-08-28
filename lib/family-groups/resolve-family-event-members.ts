import type { FamilyGroupRsvp, FamilyMemberRsvp } from "@/lib/family-groups/types";

function civilAccessForMember(
  member: FamilyMemberRsvp,
  weddingEventId: string
) {
  return member.eventAccess.find((e) => e.weddingEventId === weddingEventId);
}

function isExplicitlyInvitedToEvent(
  member: FamilyMemberRsvp,
  weddingEventId: string
): boolean {
  return civilAccessForMember(member, weddingEventId)?.invited === true;
}

function isExplicitlyExcludedFromEvent(
  member: FamilyMemberRsvp,
  weddingEventId: string
): boolean {
  const access = civilAccessForMember(member, weddingEventId);
  return access !== undefined && access.invited === false;
}

/**
 * Miembros que el titular puede incluir en un RSVP familiar por evento.
 * En civil, si el titular está invitado, puede confirmar a todo el grupo salvo
 * quienes tengan `invited=false` explícito en ese evento.
 */
export function resolveFamilyMembersForEventRsvp(
  familyGroup: FamilyGroupRsvp,
  weddingEventId: string,
  primaryEventId: string | null
): FamilyMemberRsvp[] {
  const isCivilEvent = Boolean(primaryEventId && weddingEventId !== primaryEventId);

  if (!isCivilEvent || !familyGroup.isPrimaryViewer) {
    return familyGroup.members.filter((m) => isExplicitlyInvitedToEvent(m, weddingEventId));
  }

  const primaryMember = familyGroup.members.find((m) => m.isPrimary);
  if (!primaryMember || !isExplicitlyInvitedToEvent(primaryMember, weddingEventId)) {
    return familyGroup.members.filter((m) => isExplicitlyInvitedToEvent(m, weddingEventId));
  }

  return familyGroup.members.filter((m) => !isExplicitlyExcludedFromEvent(m, weddingEventId));
}

export function isFamilyMemberEligibleForEventRsvp(
  memberId: string,
  familyGroup: FamilyGroupRsvp,
  weddingEventId: string,
  primaryEventId: string | null
): boolean {
  return resolveFamilyMembersForEventRsvp(familyGroup, weddingEventId, primaryEventId).some(
    (m) => m.id === memberId
  );
}
