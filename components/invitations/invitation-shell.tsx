import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { InvitationContent } from "@/modules/invitation/queries";
import { InvitationAudioRoot } from "./invitation-audio-root";
import { AnimatedBackground } from "./animated-background";

interface InvitationShellProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  children: React.ReactNode;
  /** When true, crossfade uses `[data-audio-zone="party"]` on the full type B exclusive block (ReceptionExclusiveSection). */
  partyAudioZone?: boolean;
  /** Hub post-RSVP: sin reproductor ni autoplay de música. */
  audioEnabled?: boolean;
}

/**
 * Wraps an invitation template.
 * - Injects the active style preset's full token set as CSS custom properties
 *   on the root <main>, plus `data-preset` / `data-motion` for CSS gating.
 * - Sections read these vars (--bg, --heading, --accent, --font-display, …)
 *   rather than hardcoding any single look, so switching the preset re-skins
 *   the entire invitation.
 * Server component — no "use client" needed.
 */
export function InvitationShell({
  content,
  theme,
  children,
  partyAudioZone = false,
  audioEnabled = true,
}: InvitationShellProps) {
  const { tokens } = theme;
  const p = tokens.palette;

  const cssVars = {
    // Color roles (color fields already merge preset + admin overrides)
    "--bg": theme.background_color,
    "--surface": p.surface,
    "--text": theme.text_color,
    "--text-muted": p.textMuted,
    "--heading": theme.heading_color,
    "--accent": theme.accent_color,
    "--accent-soft": p.accentSoft,
    "--divider": theme.divider_color,
    "--overlay": p.overlay,
    // Rey band colors (sage hero / salmon closing) — configurable per invitation
    "--rey-hero": theme.hero_bg,
    "--rey-band": theme.band_bg,
    // Typography by role
    "--font-display": tokens.fonts.display,
    "--font-serif": tokens.fonts.serif,
    "--font-sans": tokens.fonts.sans,
    // Backward-compat aliases used by existing section code
    "--font-heading": tokens.fonts.display,
    "--font-body": tokens.fonts.sans,
  } as React.CSSProperties;

  return (
    <main
      className="invite-root relative min-h-screen w-full overflow-x-hidden"
      data-preset={theme.preset}
      data-motion={tokens.motion}
      style={{
        backgroundColor: "var(--bg)",
        color: "var(--text)",
        fontFamily: "var(--font-body)",
        ...cssVars,
      }}
    >
      {/* Fondo ambiental por preset (grain / liso / papel) detrás del contenido */}
      <AnimatedBackground theme={theme} />

      <div className="relative z-10">
        {audioEnabled ? (
          <InvitationAudioRoot
            content={content}
            theme={theme}
            partyAudioZone={partyAudioZone}
          >
            {children}
          </InvitationAudioRoot>
        ) : (
          children
        )}
      </div>
    </main>
  );
}
