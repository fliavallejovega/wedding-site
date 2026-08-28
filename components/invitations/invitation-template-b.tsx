import { InvitationShell } from "./invitation-shell";
import { InvitationBodyA } from "./invitation-template-a";
import { ReceptionExclusiveSection } from "./sections/reception-exclusive-section";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  guestRsvp?: GuestRsvpState | null;
  eventRsvps?: EventGuestRsvpState[];
  eventContents?: Record<string, InvitationContent>;
}

export function InvitationTemplateB({
  content,
  theme,
  guestRsvp = null,
  eventRsvps = [],
  eventContents = {},
}: Props) {
  return (
    <InvitationShell
      content={content}
      theme={theme}
      partyAudioZone={content.party_enabled}
    >
      {/* ── Part 1: Exactly Template A ── */}
      <InvitationBodyA
        content={content}
        theme={theme}
        guestRsvp={guestRsvp}
        eventRsvps={eventRsvps}
        eventContents={eventContents}
      />

      {/* ── Part 2: Exclusive party reveal ── */}
      {content.party_enabled ? (
        <ReceptionExclusiveSection
          content={content}
          theme={theme}
          guestRsvp={guestRsvp}
        />
      ) : null}
    </InvitationShell>
  );
}
