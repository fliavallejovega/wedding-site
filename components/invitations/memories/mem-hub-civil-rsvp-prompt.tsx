"use client";

import type { InvitationContent } from "@/modules/invitation/queries";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import type { GuestMealChoiceRow, WeddingMenuCatalog } from "@/lib/menu/types";
import type { HubGuestScope } from "@/lib/guest-hub/hub-guest-scope";
import { buildMemoriesSectionVisibilityState } from "@/lib/invitation/memories-section-visibility";
import { MemDualEventRsvp } from "./mem-dual-event-rsvp";

type Props = {
  hubGuestScope: HubGuestScope;
  eventRsvps: EventGuestRsvpState[];
  eventContents: Record<string, InvitationContent>;
  guestRsvp: GuestRsvpState;
  familyGroup: FamilyGroupRsvp | null;
  menuCatalog: WeddingMenuCatalog;
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>;
};

export function MemHubCivilRsvpPrompt({
  hubGuestScope,
  eventRsvps,
  eventContents,
  guestRsvp,
  familyGroup,
  menuCatalog,
  mealChoicesByGuestId,
}: Props) {
  if (!hubGuestScope.civilRsvpPending || !hubGuestScope.civilEventId) return null;

  const civilEvent = eventRsvps.find((e) => e.weddingEventId === hubGuestScope.civilEventId);
  if (!civilEvent) return null;

  const content = eventContents[civilEvent.weddingEventId];
  const sectionVisibilityByEventId = {
    [civilEvent.weddingEventId]: buildMemoriesSectionVisibilityState(
      content ?? ({} as InvitationContent),
      null,
      content?.memories_sections
    ),
  };

  return (
    <div className="mem-hub-civil-rsvp border-b px-2 pb-2" style={{ borderColor: "var(--divider)" }}>
      <MemDualEventRsvp
        invitedEvents={[civilEvent]}
        eventContents={eventContents}
        defaultTabId={civilEvent.weddingEventId}
        primaryEventId={hubGuestScope.primaryEventId}
        guestRsvp={guestRsvp}
        familyGroup={familyGroup}
        menuCatalog={menuCatalog}
        mealChoicesByGuestId={mealChoicesByGuestId}
        avatarImgs={[]}
        sectionVisibilityByEventId={sectionVisibilityByEventId}
        successConfirmedMessage={content?.memories_rsvp_success_confirmed}
        successDeclinedMessage={content?.memories_rsvp_success_declined}
      />
    </div>
  );
}
