import { getCurrentUserProfile } from "@/lib/auth/session";
import { getInvitationData } from "@/modules/invitation/queries";
import { getGuestHubData } from "@/modules/guest/queries/guest-hub";
import { hasConfirmedAnyInvitedEvent } from "@/lib/wedding-events/resolve-active-event";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { InvitationTypeA } from "@/modules/invitation/components/invitation-type-a";
import { InvitationTypeB } from "@/modules/invitation/components/invitation-type-b";
import { InvitationRey } from "@/components/invitations/rey/invitation-rey";
import { InvitationMemories } from "@/components/invitations/memories/invitation-memories";
import { InvitationMemoriesHub } from "@/components/invitations/memories/invitation-memories-hub";

export const metadata = { title: "Your Invitation" };

export default async function InvitePage() {
  const user = await getCurrentUserProfile();
  if (!user) return null;

  const data = await getInvitationData(user.id);

  if (!data) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <p className="text-neutral-500 text-center">
          No hay invitación asignada todavía. Contacta a los organizadores.
        </p>
      </main>
    );
  }

  // Los presets "rey" / "memories" reemplazan el layout completo (cualquier tipo).
  if (data.theme.preset === "rey") {
    return (
      <InvitationRey
        content={data.content}
        theme={data.theme}
        guestRsvp={data.guestRsvp}
      />
    );
  }

  if (data.theme.preset === "memories") {
    const hubUnlocked =
      data.guestRsvp.invitation_status === "confirmed" ||
      (isMultiEventWeddingEnabled() && hasConfirmedAnyInvitedEvent(data.eventRsvps));

    if (hubUnlocked) {
      const hubData = await getGuestHubData(user.id);
      if (hubData) {
        return <InvitationMemoriesHub {...hubData} />;
      }
    }

    return (
      <InvitationMemories
        content={data.content}
        theme={data.theme}
        guestRsvp={data.guestRsvp}
        familyGroup={data.familyGroup}
        invitationSlug={data.slug}
        menuCatalog={data.menuCatalog}
        mealChoicesByGuestId={data.mealChoicesByGuestId}
        eventRsvps={data.eventRsvps}
        eventContents={data.eventContents}
      />
    );
  }

  if (data.slug === "invitation_type_a") {
    return (
      <InvitationTypeA
        content={data.content}
        theme={data.theme}
        guestRsvp={data.guestRsvp}
        eventRsvps={data.eventRsvps}
        eventContents={data.eventContents}
      />
    );
  }

  if (data.slug === "invitation_type_b") {
    return (
      <InvitationTypeB
        content={data.content}
        theme={data.theme}
        guestRsvp={data.guestRsvp}
        eventRsvps={data.eventRsvps}
        eventContents={data.eventContents}
      />
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <p className="text-neutral-500 text-center">
        Invitation type not recognized. Please contact the organizers.
      </p>
    </main>
  );
}
