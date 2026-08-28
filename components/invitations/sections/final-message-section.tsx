"use client";

import { useReveal } from "@/hooks/use-reveal";
import { TextReveal } from "@/components/invitations/text-reveal";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface FinalMessageSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

/** "2026-08-23" → "23 · 08 · 2026" (vacío si no parsea). */
function microDate(dateStr: string): string {
  if (!dateStr) return "";
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${m[3]} · ${m[2]} · ${m[1]}`;
}

export function FinalMessageSection({ content }: FinalMessageSectionProps) {
  const ref = useReveal();

  const names = content.couple_names;
  const date = microDate(content.wedding_date);
  const closing =
    content.closing_message ||
    "No podemos esperar para celebrar este día contigo.";

  // A large couple photo anchors the close — prefer a later gallery photo so it
  // differs from the hero cover; fall back to the cover.
  const photos = content.gallery_photos ?? [];
  const closingImage =
    photos[photos.length - 1]?.url || content.cover_image_url || null;
  const hasPhoto = !!closingImage;

  const headingColor = hasPhoto ? "#FBF8F2" : "var(--heading)";
  const mutedColor = hasPhoto ? "rgba(251,248,242,0.72)" : "var(--text-muted)";

  return (
    <section
      ref={ref}
      className="relative w-full min-h-[92svh] flex flex-col items-center justify-center text-center px-6 py-32 overflow-hidden"
      style={{ backgroundColor: hasPhoto ? "#0A0A0B" : "var(--bg)" }}
    >
      {hasPhoto && (
        <div className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={closingImage}
            alt="Blei & Davo"
            className="cinematic-zoom absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.28) 45%, rgba(0,0,0,0.6) 100%)",
            }}
          />
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center max-w-2xl">
        <p
          className="text-xs tracking-[0.5em] uppercase mb-10"
          style={{ color: hasPhoto ? "rgba(251,248,242,0.85)" : "var(--accent)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          Con amor,
        </p>

        {names && (
          <TextReveal
            as="p"
            className="block"
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(3.2rem, 13vw, 7.5rem)",
              lineHeight: 1,
              color: headingColor,
            }}
          >
            {names}
          </TextReveal>
        )}

        <p
          className="mt-12 max-w-md text-base sm:text-lg leading-loose"
          style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", color: headingColor }}
          data-reveal
          data-delay="150"
        >
          {closing}
        </p>

        {date && (
          <p
            className="mt-12 text-[10px] tracking-[0.5em] uppercase"
            style={{ color: mutedColor, fontFamily: "var(--font-sans)" }}
            data-reveal
            data-delay="250"
          >
            {date}
          </p>
        )}
      </div>
    </section>
  );
}
