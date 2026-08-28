import type { InvitationStatus } from "@/types/database";

export interface FamilyMemberEventAccess {
  weddingEventId: string;
  eventName: string;
  eventSlug: string;
  invited: boolean;
  rsvpStatus: InvitationStatus;
  isVegetarian: boolean | null;
}

export interface FamilyMemberRsvp {
  id: string;
  name: string;
  isPrimary: boolean;
  invitationStatus: InvitationStatus;
  isVegetarian: boolean | null;
  eventAccess: FamilyMemberEventAccess[];
}

export interface FamilyGroupRsvp {
  id: string;
  name: string;
  isPrimaryViewer: boolean;
  members: FamilyMemberRsvp[];
}

export interface FamilyGroupSummary {
  id: string;
  name: string;
  memberCount: number;
  confirmedCount: number;
  vegetarianCount: number;
  primaryGuestId: string | null;
  primaryGuestName: string | null;
}
