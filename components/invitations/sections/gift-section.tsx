"use client";

import { useReveal } from "@/hooks/use-reveal";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

export function GiftSection({ content }: Props) {
  const ref = useReveal();

  if (!content.gift_note && !content.gift_qr_url) return null;

  return (
    <section ref={ref} className="w-full px-6 py-24 sm:py-32">
      <div className="mx-auto w-full max-w-md text-center">
        <p
          className="text-[11px] tracking-[0.5em] uppercase mb-6"
          style={{ color: "var(--accent)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          Mesa de regalos
        </p>

        {content.gift_note && (
          <p
            className="mb-9 text-base leading-loose"
            style={{ color: "var(--text)", fontFamily: "var(--font-serif)" }}
            data-reveal
            data-delay="100"
          >
            {content.gift_note}
          </p>
        )}

        {content.gift_qr_url && (
          <div
            className="mx-auto flex h-40 w-40 items-center justify-center bg-white p-3"
            style={{ boxShadow: "0 20px 50px -24px rgba(0,0,0,0.5)" }}
            data-reveal
            data-delay="150"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={content.gift_qr_url}
              alt="QR de regalo"
              className="h-full w-full object-contain"
            />
          </div>
        )}
      </div>
    </section>
  );
}
