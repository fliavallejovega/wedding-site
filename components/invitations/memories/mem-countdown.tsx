"use client";

import { useCallback, useEffect, useState } from "react";
import { useReveal } from "@/hooks/use-reveal";
import { useInViewOnce } from "@/hooks/use-in-view-once";
import { parseWeddingDate } from "@/lib/invitation/parse-wedding-date";
import { cn } from "@/lib/utils";
import { MemLetters, MemLiveLayer } from "./memories-motion";
import { MemHubVenueDirections } from "./mem-hub-venue-directions";
import type { InvitationContent } from "@/modules/invitation/queries";

function serif(size: string, weight = 400): React.CSSProperties {
  return { fontFamily: "var(--font-display)", fontWeight: weight, fontSize: size, color: "var(--heading)" };
}

function sans(): React.CSSProperties {
  return { fontFamily: "var(--font-sans)" };
}

export type MemCountdownProps = {
  content?: InvitationContent;
  weddingDate?: string;
  ceremonyTime?: string;
  /** Cuenta activa sin esperar scroll (hub, landing). */
  alwaysActive?: boolean;
  /** Objetivo explícito (p. ej. prueba programada del hub). */
  targetTimestampMs?: number;
  /** `landing` = texto claro sobre fondo verde de la home. */
  variant?: "invitation" | "landing" | "hub";
};

export function MemCountdown({
  content,
  weddingDate,
  ceremonyTime,
  alwaysActive = false,
  variant = "invitation",
  targetTimestampMs,
}: MemCountdownProps) {
  const revealRef = useReveal();
  const { ref: inViewRef, visible: inViewVisible } = useInViewOnce(0.08);
  const visible = alwaysActive || inViewVisible;
  const dateIso = weddingDate ?? content?.wedding_date ?? "";
  const timeStr = ceremonyTime ?? content?.ceremony_time ?? "";
  const target =
    targetTimestampMs != null && Number.isFinite(targetTimestampMs)
      ? new Date(targetTimestampMs)
      : parseWeddingDate(dateIso, timeStr);
  const [now, setNow] = useState<number | null>(null);
  const [tickFlash, setTickFlash] = useState(false);
  const isLanding = variant === "landing";
  const isHub = variant === "hub";

  const sectionRef = useCallback(
    (node: HTMLElement | null) => {
      (revealRef as React.MutableRefObject<HTMLElement | null>).current = node;
      if (!alwaysActive) {
        (inViewRef as React.MutableRefObject<HTMLElement | null>).current = node;
      }
    },
    [revealRef, inViewRef, alwaysActive]
  );

  useEffect(() => {
    // Always sync to real client time on mount (avoids SSR hydration mismatch)
    setNow(Date.now());
    if (!visible) return;
    const id = setInterval(() => {
      setNow(Date.now());
      setTickFlash(true);
      window.setTimeout(() => setTickFlash(false), 400);
    }, 1000);
    return () => clearInterval(id);
  }, [visible]);

  if (!target) return null;

  // When now === null (first render, before client clock), render the section
  // with 0-placeholder values so useReveal can attach its observer immediately.
  // The cells are opacity:0 via [data-reveal-scale], so they stay invisible
  // until is-visible is added — by then now has been set with real values.
  const diff = now !== null ? Math.max(0, target.getTime() - now) : null;
  const d = diff !== null ? Math.floor(diff / 86400000) : 0;
  const h = diff !== null ? Math.floor((diff / 3600000) % 24) : 0;
  const m = diff !== null ? Math.floor((diff / 60000) % 60) : 0;
  const sec = diff !== null ? Math.floor((diff / 1000) % 60) : 0;

  const headingColor = isLanding ? "rgba(255,255,255,0.92)" : "var(--heading)";
  const mutedColor = isLanding ? "rgba(255,255,255,0.5)" : "var(--text-muted)";

  const cell = (v: number, label: string, delay: number) => (
    <div
      className="mem-countdown-cell mem-touchable flex flex-col items-center"
      data-reveal-scale={isHub ? undefined : true}
      style={{ transitionDelay: `${delay}ms` }}
    >
      <span
        key={v}
        className="mem-pop"
        style={{
          ...serif("clamp(2.4rem, 13vw, 3.5rem)", 500),
          lineHeight: 1,
          color: headingColor,
        }}
      >
        {v}
      </span>
      {isHub ? (
        <span
          className="mt-1 text-[12px] tracking-[0.15em]"
          style={{ ...sans(), color: mutedColor }}
        >
          {label}
        </span>
      ) : (
        <MemLetters
          as="span"
          className="mt-1 text-[12px] tracking-[0.15em]"
          style={{ ...sans(), color: mutedColor }}
          stagger={20}
        >
          {label}
        </MemLetters>
      )}
    </div>
  );

  if (diff !== null && diff <= 0) {
    return (
      <section
        ref={sectionRef}
        className={cn(
          "w-full px-6 text-center mem-live-block",
          isHub ? "pt-4 pb-2" : isLanding ? "pt-0 pb-0" : "pt-12 pb-2",
          isLanding && "mem-countdown--landing"
        )}
      >
        <p
          className="text-sm tracking-[0.3em] uppercase"
          style={{ ...sans(), color: mutedColor }}
        >
          ¡Ya llegó el día!
        </p>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      className={cn(
        "w-full px-6 text-center mem-live-block is-visible",
        isHub ? "pt-4 pb-2" : isLanding ? "pt-0 pb-0" : "pt-12 pb-2",
        isLanding && "mem-countdown--landing",
        tickFlash && "mem-countdown-tick"
      )}
      role="timer"
      aria-label="Cuenta regresiva para la boda"
    >
      {isHub ? (
        <p
          className="mb-4 text-[14px] tracking-[0.35em] uppercase mem-title-glow"
          style={{ ...sans(), color: headingColor }}
        >
          Faltan:
        </p>
      ) : (
        <MemLiveLayer delay={0}>
          <MemLetters
            as="p"
            className={cn(
              "mb-4 text-[14px] tracking-[0.35em] uppercase",
              !isLanding && "mem-title-glow"
            )}
            style={{ ...sans(), color: headingColor }}
            stagger={24}
          >
            Faltan:
          </MemLetters>
        </MemLiveLayer>
      )}
      <div className="mx-auto grid max-w-xs grid-cols-4 gap-2">
        {cell(d, "Días", 0)}
        {cell(h, "horas", 80)}
        {cell(m, "minutos", 160)}
        {cell(sec, "segundos", 240)}
      </div>
      {isHub && content ? <MemHubVenueDirections content={content} /> : null}
    </section>
  );
}
