import type { PresetFonts } from "@/lib/theme/presets";

/** Empty string = inherit active preset fonts. */
export type InvitationFontSlug =
  | ""
  | "cormorant"
  | "playfair"
  | "inter_tight"
  | "eb_garamond"
  | "bodoni"
  | "inter"
  | "great_vibes"
  | "geist";

export type InvitationFontRole = "display" | "serif" | "sans";

export type InvitationFontLoaderId =
  | "cormorant"
  | "playfair"
  | "inter_tight"
  | "eb_garamond"
  | "bodoni"
  | "inter"
  | "great_vibes"
  | "geist";

export interface InvitationFontDefinition {
  slug: InvitationFontSlug;
  label: string;
  cssVariable: string;
  familyStack: string;
  loaderId: InvitationFontLoaderId;
  /** Which typography roles this face is valid for in the CMS. */
  roles: InvitationFontRole[];
}

export const INVITATION_FONT_INHERIT_SLUG = "" as const;

export const INVITATION_FONT_ROLE_LABELS: Record<InvitationFontRole, string> = {
  display: "Títulos y nombres",
  serif: "Texto editorial",
  sans: "Etiquetas y cuerpo funcional",
};

export const INVITATION_FONT_ROLE_SETTING_KEYS: Record<InvitationFontRole, string> = {
  display: "invitation_font_display",
  serif: "invitation_font_serif",
  sans: "invitation_font_sans",
};

export const INVITATION_FONTS: InvitationFontDefinition[] = [
  {
    slug: "cormorant",
    label: "Cormorant Garamond",
    cssVariable: "--font-cormorant",
    familyStack: "var(--font-cormorant), Georgia, 'Times New Roman', serif",
    loaderId: "cormorant",
    roles: ["display", "serif"],
  },
  {
    slug: "playfair",
    label: "Playfair Display",
    cssVariable: "--font-playfair",
    familyStack: "var(--font-playfair), Georgia, 'Times New Roman', serif",
    loaderId: "playfair",
    roles: ["display", "serif"],
  },
  {
    slug: "eb_garamond",
    label: "EB Garamond",
    cssVariable: "--font-eb-garamond",
    familyStack: "var(--font-eb-garamond), Georgia, serif",
    loaderId: "eb_garamond",
    roles: ["display", "serif"],
  },
  {
    slug: "bodoni",
    label: "Bodoni Moda",
    cssVariable: "--font-bodoni",
    familyStack: "var(--font-bodoni), Georgia, serif",
    loaderId: "bodoni",
    roles: ["display", "serif"],
  },
  {
    slug: "great_vibes",
    label: "Great Vibes",
    cssVariable: "--font-script",
    familyStack: "var(--font-script), cursive",
    loaderId: "great_vibes",
    roles: ["display"],
  },
  {
    slug: "inter_tight",
    label: "Inter Tight",
    cssVariable: "--font-inter-tight",
    familyStack: "var(--font-inter-tight), system-ui, -apple-system, sans-serif",
    loaderId: "inter_tight",
    roles: ["sans"],
  },
  {
    slug: "inter",
    label: "Inter",
    cssVariable: "--font-inter",
    familyStack: "var(--font-inter), system-ui, -apple-system, sans-serif",
    loaderId: "inter",
    roles: ["sans"],
  },
  {
    slug: "geist",
    label: "Geist",
    cssVariable: "--font-geist-sans",
    familyStack: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
    loaderId: "geist",
    roles: ["sans"],
  },
];

const FONT_BY_SLUG = new Map(
  INVITATION_FONTS.map((f) => [f.slug, f] as const)
);

export function isInvitationFontSlug(value: string): value is InvitationFontSlug {
  if (value === "") return true;
  return FONT_BY_SLUG.has(value as InvitationFontSlug);
}

export function getInvitationFontDefinition(
  slug: InvitationFontSlug
): InvitationFontDefinition | null {
  if (!slug) return null;
  return FONT_BY_SLUG.get(slug) ?? null;
}

export function getFontsForRole(role: InvitationFontRole): InvitationFontDefinition[] {
  return INVITATION_FONTS.filter((f) => f.roles.includes(role));
}

export function resolveInvitationFontFamily(
  slug: InvitationFontSlug,
  presetFallback: string
): string {
  const def = getInvitationFontDefinition(slug);
  return def?.familyStack ?? presetFallback;
}

export function getInvitationFontLabel(slug: InvitationFontSlug): string {
  if (!slug) return "Heredar del preset";
  return getInvitationFontDefinition(slug)?.label ?? slug;
}

/** Human label for the effective family stack (preset or override). */
export function describeEffectiveFont(
  slug: InvitationFontSlug,
  presetFallback: string
): string {
  if (!slug) {
    return inferPresetFontName(presetFallback);
  }
  return getInvitationFontLabel(slug);
}

function inferPresetFontName(familyStack: string): string {
  if (familyStack.includes("--font-cormorant")) return "Cormorant Garamond (preset)";
  if (familyStack.includes("--font-inter-tight")) return "Inter Tight (preset)";
  if (familyStack.includes("--font-eb-garamond")) return "EB Garamond (preset)";
  if (familyStack.includes("--font-bodoni")) return "Bodoni Moda (preset)";
  if (familyStack.includes("--font-canela") || familyStack.includes("--font-ivy"))
    return "Serif del preset";
  if (familyStack.includes("--font-suisse") || familyStack.includes("--font-neue"))
    return "Sans del preset";
  return "Preset";
}

export type InvitationTypographySettings = {
  display: InvitationFontSlug;
  serif: InvitationFontSlug;
  sans: InvitationFontSlug;
};

export function parseInvitationTypographySettings(
  settings: Record<string, string | undefined>
): InvitationTypographySettings {
  const read = (key: string): InvitationFontSlug => {
    const v = settings[key];
    if (v == null || v === "") return "";
    return isInvitationFontSlug(v) ? v : "";
  };
  return {
    display: read("invitation_font_display"),
    serif: read("invitation_font_serif"),
    sans: read("invitation_font_sans"),
  };
}

export function applyTypographyOverrides(
  presetFonts: PresetFonts,
  typography: InvitationTypographySettings
): PresetFonts {
  return {
    display: resolveInvitationFontFamily(typography.display, presetFonts.display),
    serif: resolveInvitationFontFamily(typography.serif, presetFonts.serif),
    sans: resolveInvitationFontFamily(typography.sans, presetFonts.sans),
  };
}

export function collectLoaderIdsForTypography(
  presetFonts: PresetFonts,
  typography: InvitationTypographySettings
): Set<InvitationFontLoaderId> {
  const ids = new Set<InvitationFontLoaderId>();

  const addFromStack = (stack: string) => {
    if (stack.includes("--font-cormorant")) ids.add("cormorant");
    if (stack.includes("--font-playfair")) ids.add("playfair");
    if (stack.includes("--font-inter-tight")) ids.add("inter_tight");
    if (stack.includes("--font-eb-garamond")) ids.add("eb_garamond");
    if (stack.includes("--font-bodoni")) ids.add("bodoni");
    if (stack.includes("--font-inter")) ids.add("inter");
    if (stack.includes("--font-script")) ids.add("great_vibes");
    if (stack.includes("--font-geist-sans")) ids.add("geist");
    if (stack.includes("--font-canela") || stack.includes("--font-ivy"))
      ids.add("cormorant");
    if (stack.includes("--font-suisse") || stack.includes("--font-neue"))
      ids.add("inter");
  };

  const resolved = applyTypographyOverrides(presetFonts, typography);
  addFromStack(resolved.display);
  addFromStack(resolved.serif);
  addFromStack(resolved.sans);

  return ids;
}
