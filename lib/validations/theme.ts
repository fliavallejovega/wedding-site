import { z } from "zod";

/** Exactly #RRGGBB — no shorthand, no alpha, no named colours. */
export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color (#RRGGBB)");

/** Supported invitation font slugs (empty = inherit preset). */
export const invitationFontSlugSchema = z.union([
  z.literal(""),
  z.enum([
    "cormorant",
    "playfair",
    "inter_tight",
    "eb_garamond",
    "bodoni",
    "inter",
    "great_vibes",
    "geist",
  ]),
]);

/** @deprecated Legacy settings keys — use invitation_font_* instead. */
export const fontHeadingSchema = z.enum(["cormorant", "playfair", "lora"]);
export type FontHeading = z.infer<typeof fontHeadingSchema>;

/** @deprecated Legacy settings keys — use invitation_font_* instead. */
export const fontBodySchema = z.enum(["geist", "inter", "system"]);
export type FontBody = z.infer<typeof fontBodySchema>;

/** Selectable invitation style presets (see lib/theme/presets.ts). */
export const stylePresetSchema = z.enum([
  "modern_luxury",
  "editorial_vogue",
  "old_money",
  "rey",
  "memories",
]);
export type StylePresetSlug = z.infer<typeof stylePresetSchema>;

/**
 * Per-template color overrides stored as JSON in site_settings.
 * `.strict()` rejects any key not in the explicit list.
 */
export const themeConfigSchema = z
  .object({
    background_color: hexColorSchema.optional(),
    text_color: hexColorSchema.optional(),
    heading_color: hexColorSchema.optional(),
    accent_color: hexColorSchema.optional(),
    divider_color: hexColorSchema.optional(),
    /** Rey: fondo del hero (verde sage). */
    hero_color: hexColorSchema.optional(),
    /** Rey: fondo de la banda de cierre / footer (salmón). */
    band_color: hexColorSchema.optional(),
  })
  .strict();

export type ThemeConfig = z.infer<typeof themeConfigSchema>;

/**
 * Parse a raw JSON string from site_settings into a validated ThemeConfig.
 * Returns `{}` on any parse / validation failure — safe fallback.
 */
export function parseThemeConfig(raw: string): ThemeConfig {
  try {
    const json: unknown = JSON.parse(raw || "{}");
    const result = themeConfigSchema.safeParse(json);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}
