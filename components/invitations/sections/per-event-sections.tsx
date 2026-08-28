import { Divider } from "../invitation-template-a";
import { CountdownSection } from "./countdown-section";
import { EventDetailsSection } from "./event-details-section";
import { ItinerarySection } from "./itinerary-section";
import { DressCodeSection } from "./dress-code-section";
import { RsvpSection } from "./rsvp-section";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

function toGuestRsvpState(ev: EventGuestRsvpState, guestId: string): GuestRsvpState {
  return {
    id: guestId,
    invitation_status: ev.rsvpStatus,
    number_of_attendees: ev.numberOfAttendees,
    vegetarian_attendees: ev.vegetarianAttendees,
    is_vegetarian: ev.isVegetarian,
    max_attendees: ev.maxAttendees,
    confirmed_at: null,
    declined_at: null,
    confirmation_notes: ev.confirmationNotes,
    reception_rsvp_status: "pending",
    reception_attendees: 0,
    reception_confirmed_at: null,
    reception_declined_at: null,
    attends_party: ev.attendsParty,
  };
}

/**
 * The event-specific region of the invitation (gap #9): countdown, ceremony
 * details, itinerary, dress code and the RSVP block, all resolved from a single
 * event's content. Rendered standalone (single event) or inside the event tabs.
 */
export function PerEventSections({
  content,
  theme,
  variant,
  guestId,
  event,
}: {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
  guestId: string;
  event: EventGuestRsvpState;
}) {
  const sp = { content, theme, variant };

  const hasCountdown = !!content.wedding_date;
  const hasCeremony = !!(content.venue_name || content.venue_address || content.ceremony_time);
  const gxScheduleRendered =
    content.guest_experience_enabled &&
    content.gx_schedule.some(
      (s) => !!(s.title?.trim() || s.time?.trim() || s.description?.trim() || s.location?.trim())
    );
  const hasItinerary = !gxScheduleRendered && !!content.itinerary;
  const hasGxDressBlock =
    content.guest_experience_enabled &&
    (!!content.dress_code_title?.trim() ||
      !!content.dress_code_description?.trim() ||
      !!content.dress_code_notes?.trim() ||
      !!content.avoid_colors?.trim() ||
      content.dress_code_palette.length > 0 ||
      content.dress_code_gallery_urls.some((u) => u.trim()));
  const hasDressCode = !hasGxDressBlock && !!content.dress_code;

  return (
    <div className="w-full flex flex-col items-center">
      {hasCountdown && (
        <>
          <CountdownSection {...sp} />
        </>
      )}
      {hasCeremony && (
        <>
          <Divider theme={theme} />
          <EventDetailsSection
            {...sp}
            trackWeddingEventId={event.weddingEventId}
            trackGuestId={guestId}
          />
        </>
      )}
      {hasItinerary && (
        <>
          <Divider theme={theme} />
          <ItinerarySection {...sp} />
        </>
      )}
      {hasDressCode && (
        <>
          <Divider theme={theme} />
          <DressCodeSection {...sp} />
        </>
      )}
      <Divider theme={theme} />
      <RsvpSection
        content={content}
        theme={theme}
        variant={variant}
        guestRsvp={toGuestRsvpState(event, guestId)}
        weddingEventId={event.weddingEventId}
        eventName={event.eventName}
      />
    </div>
  );
}
