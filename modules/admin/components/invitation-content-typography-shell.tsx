"use client";

import type { InvitationTypographySettings } from "@/lib/fonts/invitation-font-registry";
import type { PresetFonts } from "@/lib/theme/presets";
import { InvitationTypographyFontShell } from "@/modules/admin/components/invitation-typography-font-shell";
import { InvitationTypographyPanel } from "@/modules/admin/components/invitation-typography-panel";
import { InvitationTypographyProvider } from "@/modules/admin/components/invitation-typography-context";

export function InvitationContentTypographyShell({
  children,
  initialTypography,
  presetFonts,
}: {
  children: React.ReactNode;
  initialTypography: InvitationTypographySettings;
  presetFonts: PresetFonts;
}) {
  return (
    <InvitationTypographyProvider
      initialTypography={initialTypography}
      presetFonts={presetFonts}
    >
      <InvitationTypographyFontShell>
        <div className="space-y-6">
          <InvitationTypographyPanel />
          {children}
        </div>
      </InvitationTypographyFontShell>
    </InvitationTypographyProvider>
  );
}
