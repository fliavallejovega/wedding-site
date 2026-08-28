import { InvitationTemplateA } from "@/components/invitations/invitation-template-a";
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

export function InvitationTypeA({
  content,
  theme,
  guestRsvp = null,
  eventRsvps = [],
  eventContents = {},
}: Props) {
  return (
    <InvitationTemplateA
      content={content}
      theme={theme}
      guestRsvp={guestRsvp}
      eventRsvps={eventRsvps}
      eventContents={eventContents}
    />
  );
}
