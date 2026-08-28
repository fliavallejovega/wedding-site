/**
 * Style presets — the three world-class looks the invitation can wear.
 *
 * A preset is the primary driver of the whole visual system: palette,
 * typography (by role), motion intensity, texture and ornaments. It flows
 * `presets → ResolvedTheme → CSS vars (InvitationShell) → sections`.
 *
 * Font families reference CSS variables declared in `app/globals.css` (which
 * alias the licensed self-hosted faces, with Google fallbacks until the
 * `.woff2` files land). See `app/layout.tsx`.
 */

export type StylePreset =
  | "modern_luxury"
  | "editorial_vogue"
  | "old_money"
  | "rey"
  | "memories";

export const STYLE_PRESETS_LIST: StylePreset[] = [
  "modern_luxury",
  "editorial_vogue",
  "old_money",
  "rey",
  "memories",
];

export const DEFAULT_STYLE_PRESET: StylePreset = "modern_luxury";

/** Intensity of motion. CSS gates animations off `[data-motion]`. */
export type MotionLevel = "cinematic" | "editorial" | "minimal";

/** Ambient background texture. */
export type TextureKind = "grain" | "none" | "paper";

export interface PresetPalette {
  /** Page background. */
  bg: string;
  /** Slightly raised surface (cards, sheets). */
  surface: string;
  /** Body text. */
  text: string;
  /** Muted/secondary text, labels, captions. */
  textMuted: string;
  /** Headings / names. */
  heading: string;
  /** Accent (champagne / gold). */
  accent: string;
  /** Soft accent fill (low-alpha) for hovers, washes. */
  accentSoft: string;
  /** Hairline dividers, borders. */
  divider: string;
  /** Overlay laid over hero / closing photography for legibility. */
  overlay: string;
  /** Rey: fondo del hero (verde sage). Opcional — solo lo usa el preset Rey. */
  heroBg?: string;
  /** Rey: fondo de la banda de cierre / footer (salmón). Opcional. */
  bandBg?: string;
}

export interface PresetFonts {
  /** Oversized display — names, hero, closing. */
  display: string;
  /** Editorial serif — body quotes, elegant copy. */
  serif: string;
  /** Functional sans — labels, body, UI. */
  sans: string;
}

export interface PresetTokens {
  label: string;
  description: string;
  palette: PresetPalette;
  fonts: PresetFonts;
  motion: MotionLevel;
  texture: TextureKind;
  /** When true, sections may render ornaments (monogram, hairline flourishes). */
  ornaments: boolean;
}

export const STYLE_PRESETS: Record<StylePreset, PresetTokens> = {
  // ── Modern Luxury — Apple / Cartier / Dior ────────────────────────────────
  modern_luxury: {
    label: "Modern Luxury",
    description:
      "Negro profundo, blanco y champagne. Cinemático, fotografía protagonista.",
    palette: {
      bg: "#0A0A0B",
      surface: "#141416",
      text: "rgba(244,244,246,0.78)",
      textMuted: "rgba(244,244,246,0.46)",
      heading: "#FCFCFD",
      accent: "#C9A86A",
      accentSoft: "rgba(201,168,106,0.16)",
      divider: "rgba(255,255,255,0.12)",
      overlay: "rgba(0,0,0,0.42)",
    },
    fonts: {
      display: "var(--font-canela), Georgia, 'Times New Roman', serif",
      serif: "var(--font-canela), Georgia, serif",
      sans: "var(--font-suisse), system-ui, -apple-system, sans-serif",
    },
    motion: "cinematic",
    texture: "grain",
    ornaments: false,
  },

  // ── Editorial Vogue — magazine cover ──────────────────────────────────────
  editorial_vogue: {
    label: "Editorial Vogue",
    description:
      "Marfil y blanco roto con dorado sutil. Tipo portada de revista, mucho aire.",
    palette: {
      bg: "#F4F1EA",
      surface: "#FBFAF6",
      text: "rgba(38,35,30,0.82)",
      textMuted: "rgba(38,35,30,0.52)",
      heading: "#1B1916",
      accent: "#A8843E",
      accentSoft: "rgba(168,132,62,0.12)",
      divider: "rgba(27,25,22,0.16)",
      overlay: "rgba(20,18,14,0.30)",
    },
    fonts: {
      display: "var(--font-ivy), Georgia, serif",
      serif: "var(--font-canela), Georgia, serif",
      sans: "var(--font-neue), system-ui, -apple-system, sans-serif",
    },
    motion: "editorial",
    texture: "none",
    ornaments: true,
  },

  // ── European Old Money — aristocratic, letterpress ────────────────────────
  old_money: {
    label: "European Old Money",
    description:
      "Marfil cálido, piedra y oro viejo. Papel, letterpress y monograma. Casi sin animación.",
    palette: {
      bg: "#EDE7DA",
      surface: "#F5F0E5",
      text: "rgba(48,42,32,0.84)",
      textMuted: "rgba(48,42,32,0.54)",
      heading: "#2A2419",
      accent: "#9C8456",
      accentSoft: "rgba(156,132,86,0.14)",
      divider: "rgba(42,36,25,0.20)",
      overlay: "rgba(30,25,16,0.34)",
    },
    fonts: {
      display: "var(--font-bodoni), Georgia, serif",
      serif: "var(--font-eb-garamond), Georgia, serif",
      sans: "var(--font-neue), system-ui, -apple-system, sans-serif",
    },
    motion: "minimal",
    texture: "paper",
    ornaments: true,
  },

  // ── Rey — réplica del template Squarespace "Rey/Fluid" (pastel romántico) ──
  // Claro y aireado: hero verde sage, secciones blush/durazno y blanco, títulos
  // en serif terracota, banda de cierre salmón con texto crema. Serif de alto
  // contraste (display) + sans (Inter Tight). Todos los colores son
  // configurables desde el selector del admin (paleta por invitación).
  rey: {
    label: "Rey",
    description:
      "Pastel romántico: hero verde sage, secciones blush, títulos terracota, cierre salmón. Configurable (réplica Squarespace Rey).",
    palette: {
      bg: "#F5E2DA", // blush — fondo de secciones
      surface: "#FFFFFF", // secciones blancas (hotel)
      text: "rgba(94,74,66,0.82)",
      textMuted: "rgba(94,74,66,0.52)",
      heading: "#BE7A63", // terracota — títulos
      accent: "#C68A72", // terracota — labels, links, botones
      accentSoft: "rgba(198,138,114,0.14)",
      divider: "rgba(120,82,68,0.20)",
      overlay: "rgba(60,40,32,0.30)",
      heroBg: "#AAC6B4", // verde sage — hero
      bandBg: "#E0937C", // salmón — cierre + footer
    },
    fonts: {
      display: "var(--font-cormorant), 'Times New Roman', Georgia, serif",
      serif: "var(--font-cormorant), Georgia, serif",
      sans: "var(--font-inter-tight), system-ui, -apple-system, sans-serif",
    },
    motion: "editorial",
    texture: "none",
    ornaments: false,
  },

  // ── Memories — invitación vertical "Diseño Memories" ──────────────────────
  // Mobile, crema cálido, verde olivo/sage para títulos·iconos·botones, nombres
  // en cursiva (script), fotos con borde de papel rasgado. Countdown, timeline,
  // Ceremonia/Fiesta con botón, Instagram y Playlist.
  memories: {
    label: "Memories",
    description:
      "Vertical mobile: crema, verde olivo, nombres en cursiva y fotos rasgadas. Countdown, timeline, Instagram y playlist.",
    palette: {
      bg: "#F3EEE2", // crema cálido
      surface: "#FBF8F0",
      text: "rgba(72,66,54,0.85)",
      textMuted: "rgba(72,66,54,0.55)",
      heading: "#6E7B63", // verde olivo / sage
      accent: "#7C8A6B", // verde botón
      accentSoft: "rgba(124,138,107,0.14)",
      divider: "rgba(110,123,99,0.30)",
      overlay: "rgba(40,42,30,0.28)",
    },
    fonts: {
      display: "var(--font-cormorant), Georgia, serif",
      serif: "var(--font-cormorant), Georgia, serif",
      sans: "var(--font-inter-tight), system-ui, -apple-system, sans-serif",
    },
    motion: "editorial",
    texture: "none",
    ornaments: false,
  },
};

/** Narrow an arbitrary string to a valid preset, falling back to the default. */
export function coerceStylePreset(value: string | null | undefined): StylePreset {
  return value && value in STYLE_PRESETS
    ? (value as StylePreset)
    : DEFAULT_STYLE_PRESET;
}
