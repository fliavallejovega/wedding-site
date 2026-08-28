"use client";

import { useReveal } from "@/hooks/use-reveal";
import { WeddingButton } from "@/components/ui/wedding-button";
import { ParallaxSection } from "@/components/invitations/parallax-section";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface StorySectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

export function StorySection({ content }: StorySectionProps) {
  const ref = useReveal();

  if (!content.body) return null;

  const quote = content.body_quote?.trim();
  // Use a gallery photo as the editorial companion image (not the hero cover).
  const storyImage = content.gallery_photos?.[1]?.url || content.gallery_photos?.[0]?.url || null;

  return (
    <section ref={ref} className="w-full overflow-x-clip px-6 py-28 sm:py-40">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          {/* Editorial image */}
          {storyImage && (
            <ParallaxSection speed={0.06} className="order-1 lg:order-none">
              <div className="overflow-hidden" data-reveal-fade>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={storyImage}
                  alt="Nuestra historia"
                  className="cinematic-zoom w-full h-full object-cover aspect-[4/5]"
                />
              </div>
            </ParallaxSection>
          )}

          {/* Text */}
          <div className={storyImage ? "" : "max-w-2xl mx-auto text-center"}>
            <p
              className="text-[11px] tracking-[0.5em] uppercase mb-8"
              style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
              data-reveal
            >
              Nuestra Historia
            </p>

            {quote && (
              <p
                className="mb-8 fade-up-slow"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(1.9rem, 4.5vw, 3.2rem)",
                  lineHeight: 1.12,
                  color: "var(--heading)",
                }}
              >
                {quote}
              </p>
            )}

            <p
              className="text-base sm:text-lg leading-loose"
              style={{ fontFamily: "var(--font-serif)", color: "var(--text)" }}
              data-reveal
              data-delay="150"
            >
              {content.body}
            </p>

            {content.rsvp_url && (
              <WeddingButton
                as="a"
                variant="ghost"
                size="sm"
                href={content.rsvp_url}
                className="mt-8 lux-underline"
                style={{ color: "var(--accent)", fontFamily: "var(--font-sans)" }}
                data-reveal
                data-delay="250"
              >
                Leer más
              </WeddingButton>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
