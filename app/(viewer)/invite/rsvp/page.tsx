import { redirect } from "next/navigation";
import Link from "next/link";
import { requireViewerOrAdmin } from "@/lib/auth/session";
import { getInvitationData } from "@/modules/invitation/queries";
import { InvitationShell } from "@/components/invitations/invitation-shell";
import { MemRsvpLazy } from "@/components/invitations/memories/mem-rsvp-lazy";
import { resolveMemoriesPhotoSets } from "@/lib/invitation/memories-photos";
import { resolveMemoriesInvitationContent } from "@/lib/invitation/resolve-memories-content";
import { isMemoriesMenuEnabled } from "@/lib/invitation/memories-section-visibility";
import { emptyMenuCatalog } from "@/lib/menu/types";

export const metadata = { title: "Modificar confirmación" };

export default async function InviteRsvpPage() {
  const user = await requireViewerOrAdmin();
  const data = await getInvitationData(user.id);

  if (!data) {
    redirect("/invite");
  }

  if (data.theme.preset !== "memories") {
    redirect("/invite");
  }

  const { avatarImgs } = resolveMemoriesPhotoSets(
    data.content.cover_image_url,
    data.content.gallery_photos ?? []
  );

  const resolvedContent = resolveMemoriesInvitationContent(
    data.content,
    data.eventRsvps ?? [],
    data.eventContents ?? {}
  );
  const menuEnabled = isMemoriesMenuEnabled(resolvedContent, data.slug);

  return (
    <InvitationShell content={data.content} theme={data.theme} audioEnabled={false}>
      <div
        className="mem-anim mx-auto w-full max-w-[480px] overflow-hidden sm:max-w-[600px] lg:max-w-[760px]"
        style={{ backgroundColor: "var(--surface)", boxShadow: "0 12px 60px rgba(60,55,40,0.16)" }}
      >
        <div className="px-4 pt-6">
          <Link
            href="/invite"
            className="text-[11px] tracking-[0.16em] uppercase underline-offset-4 hover:underline"
            style={{ color: "var(--accent)" }}
          >
            ← Volver al panel
          </Link>
        </div>
        <MemRsvpLazy
          guestRsvp={data.guestRsvp}
          familyGroup={data.familyGroup}
          images={avatarImgs}
          deadline={data.content.rsvp_deadline}
          menuCatalog={data.menuCatalog ?? emptyMenuCatalog()}
          mealChoicesByGuestId={data.mealChoicesByGuestId}
          menuEnabled={menuEnabled}
          successRedirectTo="/invite"
          successConfirmedMessage={data.content.memories_rsvp_success_confirmed}
          successDeclinedMessage={data.content.memories_rsvp_success_declined}
        />
      </div>
    </InvitationShell>
  );
}
