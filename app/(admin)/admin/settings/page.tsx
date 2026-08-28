import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { getInvitationTypographyContext } from "@/lib/invitation/typography-settings";
import { InvitationTypographyFontShell } from "@/modules/admin/components/invitation-typography-font-shell";
import { InvitationTypographyProvider } from "@/modules/admin/components/invitation-typography-context";
import { SettingsForm } from "@/modules/admin/components/settings-form";

export const metadata = { title: "Settings — CMS" };

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: settingsRows } = await supabase
    .from("site_settings")
    .select("key, value");

  const settings = Object.fromEntries(
    (settingsRows ?? []).map((r) => [r.key, r.value])
  );
  const typographyContext = await getInvitationTypographyContext();

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900 mb-2">
        Settings
      </h1>
      <p className="text-sm text-neutral-500 mb-6">
        Configure global site and gallery options.
      </p>

      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <InvitationTypographyProvider
          initialTypography={typographyContext.typography}
          presetFonts={typographyContext.presetFonts}
        >
          <InvitationTypographyFontShell>
            <SettingsForm settings={settings} />
          </InvitationTypographyFontShell>
        </InvitationTypographyProvider>
      </div>
    </div>
  );
}
