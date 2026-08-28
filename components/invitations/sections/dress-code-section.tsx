"use client";

import { useReveal } from "@/hooks/use-reveal";
import { WeddingSection } from "@/components/ui/wedding-section";
import { WeddingContainer } from "@/components/ui/wedding-container";
import { WeddingHeading } from "@/components/ui/wedding-heading";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface DressCodeSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

export function DressCodeSection({ content, variant }: DressCodeSectionProps) {
  const ref = useReveal();

  if (!content.dress_code) return null;

  if (variant === "a") {
    return (
      <section ref={ref} className="w-full">
        <WeddingSection spacing="compact" align="center">
          <WeddingContainer size="narrow" center>
            <WeddingHeading
              as="p"
              size="label"
              font="serif"
              className="mb-5"
              style={{ color: "var(--accent)" }}
              data-reveal
            >
              Dress Code
            </WeddingHeading>

            <WeddingHeading
              as="p"
              size="xl"
              font="serif"
              italic
              style={{ color: "var(--heading)" }}
              data-reveal
              data-delay="100"
            >
              {content.dress_code}
            </WeddingHeading>

            {/* Flourish */}
            <div
              className="flex items-center gap-3 mt-8"
              data-reveal
              data-delay="200"
            >
              <span className="block w-8 h-px" style={{ backgroundColor: "var(--divider)" }} />
              <span
                className="block rounded-full"
                style={{ width: 4, height: 4, backgroundColor: "var(--accent)" }}
              />
              <span className="block w-8 h-px" style={{ backgroundColor: "var(--divider)" }} />
            </div>
          </WeddingContainer>
        </WeddingSection>
      </section>
    );
  }

  /* ── Variant B — Uppercase editorial block ───────────────────────────── */
  return (
    <section ref={ref} className="w-full">
      <WeddingSection spacing="compact">
        <WeddingContainer size="default">
          <WeddingHeading
            as="p"
            size="label"
            font="sans"
            className="mb-5"
            style={{ color: "var(--accent)" }}
            data-reveal
          >
            Dress Code
          </WeddingHeading>

          <WeddingHeading
            as="p"
            size="2xl"
            font="serif"
            tracking="wide"
            className="uppercase"
            style={{ color: "var(--heading)" }}
            data-reveal
            data-delay="100"
          >
            {content.dress_code}
          </WeddingHeading>
        </WeddingContainer>
      </WeddingSection>
    </section>
  );
}
