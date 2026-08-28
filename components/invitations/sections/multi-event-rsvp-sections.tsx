"use client";

import { RsvpSection } from "./rsvp-section";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { GuestRsvpState } from "@/types/database";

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

export function MultiEventRsvpSections({
  content,
  theme,
  variant,
  guestId,
  eventRsvps,
}: {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
  guestId: string;
  eventRsvps: EventGuestRsvpState[];
}) {
  const invited = eventRsvps.filter((e) => e.invited);

  if (invited.length === 0) return null;

  return (
    <>
      {invited.map((ev, i) => (
        <div key={ev.weddingEventId} className={i > 0 ? "mt-4" : ""}>
          {invited.length > 1 && (
            <p
              className="text-center text-xs uppercase tracking-widest mb-4"
              style={{ color: "var(--accent)", fontFamily: "var(--font-body)" }}
            >
              {ev.eventName}
            </p>
          )}
          <RsvpSection
            content={content}
            theme={theme}
            variant={variant}
            guestRsvp={toGuestRsvpState(ev, guestId)}
            weddingEventId={ev.weddingEventId}
            eventName={ev.eventName}
          />
        </div>
      ))}
    </>
  );
}
