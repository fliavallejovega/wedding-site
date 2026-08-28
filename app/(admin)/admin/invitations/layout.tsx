import "@/app/styles/invitation.css";
import { FullInvitationFontShell } from "@/components/fonts/full-invitation-font-shell";
import { getInvitationFontLoaderClassNameFromSettings } from "@/lib/fonts/invitation-fonts";
import { getInvitationTypographyContext } from "@/lib/invitation/typography-settings";

export default async function AdminInvitationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings } = await getInvitationTypographyContext();
  const loaderClassName = getInvitationFontLoaderClassNameFromSettings(settings);

  return (
    <FullInvitationFontShell loaderClassName={loaderClassName}>
      {children}
    </FullInvitationFontShell>
  );
}
