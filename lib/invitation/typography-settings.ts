import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  parseInvitationTypographySettings,
  type InvitationTypographySettings,
} from "@/lib/fonts/invitation-font-registry";
import { STYLE_PRESETS, coerceStylePreset } from "@/lib/theme/presets";

const TYPOGRAPHY_SETTING_KEYS = [
  "invitation_style_preset",
  "invitation_font_display",
  "invitation_font_serif",
  "invitation_font_sans",
] as const;

export type InvitationTypographyContext = {
  preset: ReturnType<typeof coerceStylePreset>;
  presetFonts: (typeof STYLE_PRESETS)[keyof typeof STYLE_PRESETS]["fonts"];
  typography: InvitationTypographySettings;
  settings: Record<string, string>;
};

export async function getInvitationTypographyContext(): Promise<InvitationTypographyContext> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", [...TYPOGRAPHY_SETTING_KEYS]);

  const settings = Object.fromEntries((data ?? []).map((r) => [r.key, r.value ?? ""]));
  const preset = coerceStylePreset(settings.invitation_style_preset);
  const presetFonts = STYLE_PRESETS[preset].fonts;
  const typography = parseInvitationTypographySettings(settings);

  return { preset, presetFonts, typography, settings };
}
