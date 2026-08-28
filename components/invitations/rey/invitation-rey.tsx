import { InvitationShell } from "@/components/invitations/invitation-shell";
import { RsvpSection } from "@/components/invitations/sections/rsvp-section";
import {
  ReyHeader,
  ReyHero,
  ReyStatement,
  ReyWhenWhere,
  ReyAccommodations,
  ReyRegistry,
  ReyClosing,
  ReyFooter,
} from "./rey-sections";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  guestRsvp?: GuestRsvpState | null;
}

/**
 * Invitación con el preset "rey" — réplica del template Squarespace Rey/Fluid
 * (look pastel romántico). Orden del demo real:
 *   Header → Hero(sage) → Statement → When/Where → Accommodations(blanco) →
 *   Registry → Closing(salmón) → RSVP → Footer(salmón).
 *
 * Todos los colores salen de CSS vars del tema → configurables desde el selector
 * del admin (incl. hero verde y banda salmón). Reutiliza RsvpSection.
 */
export function InvitationRey({ content, theme, guestRsvp = null }: Props) {
  const sp = { content, theme, variant: "a" as const };
  const heroImage =
    content.cover_image_url || content.gallery_photos?.[0]?.url || null;

  return (
    <InvitationShell content={content} theme={theme}>
      <ReyHeader content={content} />
      <ReyHero content={content} image={heroImage} />
      <ReyStatement content={content} />
      <ReyWhenWhere content={content} />
      <ReyAccommodations content={content} />
      <ReyRegistry content={content} />
      <ReyClosing content={content} />
      <div id="rsvp">
        <RsvpSection {...sp} guestRsvp={guestRsvp} />
      </div>
      <ReyFooter content={content} />
    </InvitationShell>
  );
}
