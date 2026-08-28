import {
  STYLE_PRESETS,
  coerceStylePreset,
  type PresetTokens,
  type StylePreset,
} from "@/lib/theme/presets";
import {
  applyTypographyOverrides,
  parseInvitationTypographySettings,
} from "@/lib/fonts/invitation-font-registry";
import { parseThemeConfig } from "@/lib/validations/theme";

export interface ResolvedTheme {
  /** Selected style preset — primary driver of the whole visual system. */
  preset: StylePreset;
  /** Full token set for the active preset (palette, fonts, motion, texture). */
  tokens: PresetTokens;

  // ── Legacy color roles (kept for backward compat with section code) ───────
  background_color: string;
  text_color: string;
  heading_color: string;
  accent_color: string;
  divider_color: string;
  /** CSS font-family value for headings (now the preset display face). */
  font_heading: string;
  /** CSS font-family value for body text (now the preset sans face). */
  font_body: string;

  // ── Rey-specific band colors (sage hero / salmon closing) ─────────────────
  /** Rey hero background (verde sage). Falls back to bg when the preset has none. */
  hero_bg: string;
  /** Rey closing/footer band background (salmón). Falls back to accent. */
  band_bg: string;
}

// ─── Main resolver ────────────────────────────────────────────────────────────

export type TemplateSlug = "invitation_type_a" | "invitation_type_b";

/**
 * Build a fully resolved theme for a given template slug.
 *
 * The selected style preset (`invitation_style_preset`) is the primary driver
 * of the invitation palette, typography and motion/texture. We deliberately
 * ignore the legacy *global* palette settings (`primary_color`, `accent_color`,
 * …) because they were force-seeded to the old sage palette in the DB and would
 * make every preset render identically.
 *
 * On top of the preset we DO honour the per-template color overrides stored as
 * JSON in `invitation_a_theme_config` / `invitation_b_theme_config`. These are
 * empty (`{}`) by default — so presets are unchanged until an admin explicitly
 * picks a color in the settings selector, at which point that single role is
 * overridden for the matching template.
 */
export function resolveTheme(
  slug: TemplateSlug,
  settings: Record<string, string>
): ResolvedTheme {
  const preset = coerceStylePreset(settings["invitation_style_preset"]);
  const baseTokens = STYLE_PRESETS[preset];
  const typography = parseInvitationTypographySettings(settings);
  const tokens: PresetTokens = {
    ...baseTokens,
    fonts: applyTypographyOverrides(baseTokens.fonts, typography),
  };

  const overrideKey =
    slug === "invitation_type_b"
      ? "invitation_b_theme_config"
      : "invitation_a_theme_config";
  const overrides = parseThemeConfig(settings[overrideKey] ?? "");

  return {
    preset,
    tokens,
    background_color: overrides.background_color ?? tokens.palette.bg,
    text_color: overrides.text_color ?? tokens.palette.text,
    heading_color: overrides.heading_color ?? tokens.palette.heading,
    accent_color: overrides.accent_color ?? tokens.palette.accent,
    divider_color: overrides.divider_color ?? tokens.palette.divider,
    font_heading: tokens.fonts.display,
    font_body: tokens.fonts.sans,
    hero_bg: overrides.hero_color ?? tokens.palette.heroBg ?? tokens.palette.bg,
    band_bg: overrides.band_color ?? tokens.palette.bandBg ?? tokens.palette.accent,
  };
}
