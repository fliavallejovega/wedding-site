"use client";

import { useReveal } from "@/hooks/use-reveal";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface HeroSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

/** Split "Blei y Davo" / "Blei & Davo" into the two names for a stacked layout. */
function splitNames(s: string): [string, string] | null {
  const parts = s.split(/\s+(?:y|&|and|\+)\s+/i);
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
    return [parts[0].trim(), parts[1].trim()];
  }
  return null;
}

function initial(s: string): string {
  return s.trim().charAt(0).toUpperCase();
}

export function HeroSection({ content, theme }: HeroSectionProps) {
  const ref = useReveal(0.05);
  const names = splitNames(content.couple_names || content.subheadline || "");
  const hasPhoto = !!content.cover_image_url;
  const ornaments = theme.tokens.ornaments;
  const isOldMoney = theme.preset === "old_money";

  // Over a photo, text is always light for legibility (regardless of preset).
  // Without a photo, fall back to the preset's own heading/text tokens.
  const headingColor = hasPhoto ? "#FBF8F2" : "var(--heading)";
  const mutedColor = hasPhoto ? "rgba(251,248,242,0.72)" : "var(--text-muted)";
  const baseBg = hasPhoto ? "#0A0A0B" : "var(--bg)";

  const nameStyle: React.CSSProperties = {
    fontFamily: "var(--font-display)",
    fontSize: "clamp(3.6rem, 17vw, 9rem)",
    lineHeight: 0.92,
    color: headingColor,
    letterSpacing: "-0.01em",
  };

  return (
    <section
      ref={ref}
      className="relative w-full min-h-[100svh] flex flex-col items-center justify-center overflow-hidden"
      style={{ backgroundColor: baseBg }}
    >
      {/* Cover photo — the protagonist, full-bleed with a slow cinematic settle */}
      {hasPhoto && (
        <div className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={content.cover_image_url}
            alt="Portada de la boda"
            className="cinematic-zoom absolute inset-0 w-full h-full object-cover"
          />
          {/* Legibility overlay — soft top, stronger toward the bottom */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.14) 32%, rgba(0,0,0,0.28) 64%, rgba(0,0,0,0.62) 100%)",
            }}
          />
        </div>
      )}

      {/* ── Center composition ─────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col items-center text-center px-8 w-full max-w-3xl">
        {/* Kicker */}
        <p
          className="text-[11px] sm:text-xs tracking-[0.5em] uppercase mb-10"
          style={{ fontFamily: "var(--font-sans)", color: mutedColor }}
          data-reveal
        >
          {content.headline || "Nos casamos"}
        </p>

        {/* Old Money monogram — entwined initials above the names */}
        {isOldMoney && names && (
          <div
            className="mb-8 fade-up-slow"
            style={{
              fontFamily: "var(--font-display)",
              color: hasPhoto ? "#FBF8F2" : "var(--accent)",
            }}
          >
            <span style={{ fontSize: "clamp(2.6rem, 9vw, 4.4rem)", letterSpacing: "0.04em" }}>
              {initial(names[0])}
              <span style={{ margin: "0 -0.12em", opacity: 0.85 }}>·</span>
              {initial(names[1])}
            </span>
          </div>
        )}

        {/* Names — gigantic, stacked */}
        <div className="fade-up-slow" data-dur="1800">
          {names ? (
            <div className="flex flex-col items-center">
              <span className="block" style={nameStyle}>
                {names[0]}
              </span>
              <span
                className="block my-2 sm:my-3"
                style={{
                  fontFamily: ornaments ? "var(--font-serif)" : "var(--font-display)",
                  fontSize: "clamp(1.6rem, 6vw, 2.8rem)",
                  fontStyle: "italic",
                  color: hasPhoto ? "rgba(251,248,242,0.85)" : "var(--accent)",
                }}
              >
                &
              </span>
              <span className="block" style={nameStyle}>
                {names[1]}
              </span>
            </div>
          ) : (
            <h1 style={{ ...nameStyle, fontSize: "clamp(3rem, 13vw, 7rem)" }}>
              {content.couple_names || content.subheadline}
            </h1>
          )}
        </div>

        {/* Date + place — quiet, editorial */}
        <div
          className="mt-10 flex flex-col items-center gap-3 fade-up-slow"
          data-dur="1800"
        >
          {content.date_label && (
            <p
              className="text-xs sm:text-sm tracking-[0.42em] uppercase"
              style={{ fontFamily: "var(--font-sans)", color: headingColor }}
            >
              {content.date_label}
            </p>
          )}
          {content.couple_names && content.subheadline && (
            <p
              className="text-[11px] tracking-[0.4em] uppercase"
              style={{ fontFamily: "var(--font-sans)", color: mutedColor }}
            >
              {content.subheadline}
            </p>
          )}
        </div>
      </div>

      {/* Scroll hint */}
      <div
        className="absolute bottom-10 inset-x-0 z-10 flex flex-col items-center gap-3"
        data-reveal
        data-delay="500"
      >
        <span
          className="block w-px h-10 origin-top"
          style={{
            background: hasPhoto ? "rgba(251,248,242,0.45)" : "var(--divider)",
            animation: "scrollIndicator 2.4s ease-in-out infinite",
          }}
        />
      </div>
    </section>
  );
}
