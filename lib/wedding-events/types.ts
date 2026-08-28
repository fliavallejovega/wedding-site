import type { InvitationStatus } from "@/types/database";

export interface WeddingEvent {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  event_type: string;
  event_date: string | null;
  event_time: string | null;
  venue_name: string | null;
  venue_address: string | null;
  venue_latitude: number | null;
  venue_longitude: number | null;
  sort_order: number;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GuestEventParticipation {
  id: string;
  guest_id: string;
  wedding_event_id: string;
  invited: boolean;
  max_attendees: number;
  rsvp_status: InvitationStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  confirmation_notes: string | null;
  confirmed_at: string | null;
  declined_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GuestEventParticipationWithEvent extends GuestEventParticipation {
  wedding_events: Pick<WeddingEvent, "id" | "slug" | "name" | "sort_order" | "is_primary"> | null;
}

export interface EventGuestRsvpState {
  weddingEventId: string;
  eventSlug: string;
  eventName: string;
  invited: boolean;
  rsvpStatus: InvitationStatus;
  numberOfAttendees: number;
  vegetarianAttendees: number;
  isVegetarian: boolean | null;
  maxAttendees: number;
  confirmationNotes: string | null;
  attendsParty: boolean | null;
}
