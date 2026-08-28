import localFont from "next/font/local";
import {
  Cormorant_Garamond,
  Inter_Tight,
  EB_Garamond,
  Bodoni_Moda,
  Great_Vibes,
  Inter,
} from "next/font/google";
import {
  collectLoaderIdsForTypography,
  parseInvitationTypographySettings,
  type InvitationFontLoaderId,
} from "@/lib/fonts/invitation-font-registry";
import { STYLE_PRESETS, coerceStylePreset, type PresetFonts } from "@/lib/theme/presets";

/** Preset Memories + login editorial (display + sans). */
export const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

/** Auth (login) — sin preload para no competir con Geist en LCP móvil. */
export const cormorantAuth = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

export const authFontClassName = cormorantAuth.variable;

export const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});

export const playfairDisplay = localFont({
  src: [
    {
      path: "../../public/fonts/playfair/PlayfairDisplay-VariableFont_wght.ttf",
      weight: "400 900",
      style: "normal",
    },
    {
      path: "../../public/fonts/playfair/PlayfairDisplay-Italic-VariableFont_wght.ttf",
      weight: "400 900",
      style: "italic",
    },
  ],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
});

/** Presets adicionales (preview admin / otras plantillas). */
export const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

export const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const greatVibes = Great_Vibes({
  variable: "--font-script",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

const LOADER_CLASS_NAMES: Record<InvitationFontLoaderId, string> = {
  cormorant: cormorant.variable,
  playfair: playfairDisplay.variable,
  inter_tight: interTight.variable,
  eb_garamond: ebGaramond.variable,
  bodoni: bodoni.variable,
  inter: inter.variable,
  great_vibes: greatVibes.variable,
  geist: "",
};

export function getInvitationFontLoaderClassName(
  loaderIds: Iterable<InvitationFontLoaderId>
): string {
  const classes = new Set<string>();
  for (const id of loaderIds) {
    const cls = LOADER_CLASS_NAMES[id];
    if (cls) classes.add(cls);
  }
  return [...classes].join(" ");
}

export function getInvitationFontLoaderClassNameFromSettings(
  settings: Record<string, string | undefined>
): string {
  const preset = coerceStylePreset(settings.invitation_style_preset);
  const presetFonts: PresetFonts = STYLE_PRESETS[preset].fonts;
  const typography = parseInvitationTypographySettings(settings);
  const loaderIds = collectLoaderIdsForTypography(presetFonts, typography);
  return getInvitationFontLoaderClassName(loaderIds);
}

export const fullInvitationFontClassName = getInvitationFontLoaderClassName([
  "cormorant",
  "playfair",
  "inter_tight",
  "eb_garamond",
  "bodoni",
  "inter",
  "great_vibes",
]);

/** Hub + invitación Memories (mínimo para LCP si no hay overrides). */
export const memoriesInvitationFontClassName = getInvitationFontLoaderClassName([
  "cormorant",
  "inter_tight",
]);
