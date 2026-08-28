import { requireViewerOrAdmin } from "@/lib/auth/session";
import { getInvitationFontLoaderClassNameFromSettings } from "@/lib/fonts/invitation-fonts";
import { getInvitationTypographyContext } from "@/lib/invitation/typography-settings";
import { MemoriesInvitationFontShell } from "@/components/fonts/invitation-font-shell";
import { TextSizeControl } from "@/components/shared/text-size-control";
import { PwaSerwistProvider } from "@/components/pwa/serwist-provider";
import { AppToaster } from "@/components/shared/app-toaster";

export default async function ViewerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireViewerOrAdmin();
  const { settings } = await getInvitationTypographyContext();
  const loaderClassName = getInvitationFontLoaderClassNameFromSettings(settings);

  return (
    <PwaSerwistProvider>
      <MemoriesInvitationFontShell className="min-h-full" loaderClassName={loaderClassName}>
        {children}
        <TextSizeControl />
      </MemoriesInvitationFontShell>
      <AppToaster />
    </PwaSerwistProvider>
  );
}
