"use client";

import { useReveal } from "@/hooks/use-reveal";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

/**
 * Itinerary format (one per line):
 *   TIME | Label | Emoji (optional, ignored — kept for back-compat)
 */
function parseItinerary(raw: string) {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((s) => s.trim());
      return { time: parts[0] ?? "", label: parts[1] ?? parts[0] ?? "" };
    });
}

export function ItinerarySection({ content }: Props) {
  const ref = useReveal();

  if (!content.itinerary) return null;

  const items = parseItinerary(content.itinerary);
  if (!items.length) return null;

  return (
    <section ref={ref} className="w-full px-6 py-24 sm:py-32">
      <div className="mx-auto w-full max-w-lg">
        <p
          className="text-center text-[11px] tracking-[0.5em] uppercase mb-14"
          style={{ color: "var(--accent)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          Itinerario
        </p>

        <div className="relative">
          {/* Vertical hairline */}
          <span
            className="absolute top-1 bottom-1 w-px"
            style={{ left: "92px", backgroundColor: "var(--divider)" }}
            aria-hidden
          />

          <div className="space-y-10">
            {items.map((item, i) => (
              <div
                key={i}
                className="flex items-baseline gap-6"
                data-reveal
                data-delay={String(Math.min(i * 100, 600)) as "100" | "200" | "300" | "400" | "500" | "600"}
              >
                <div
                  className="w-[68px] shrink-0 text-right text-xs tracking-[0.2em] uppercase"
                  style={{ color: "var(--text-muted)", fontFamily: "var(--font-sans)" }}
                >
                  {item.time}
                </div>
                <span
                  className="relative z-10 mt-1 block h-2 w-2 shrink-0 translate-x-[-4px] rounded-full"
                  style={{ backgroundColor: "var(--accent)" }}
                  aria-hidden
                />
                <div
                  className="flex-1 text-lg leading-snug"
                  style={{ color: "var(--heading)", fontFamily: "var(--font-serif)" }}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
