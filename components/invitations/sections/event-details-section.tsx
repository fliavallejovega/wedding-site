"use client";

import { useReveal } from "@/hooks/use-reveal";
import { MapLinks } from "@/components/invitations/map-links";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface EventDetailsSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
  /** Per-event tracking context (gap #8). Set only in multi-event mode. */
  trackWeddingEventId?: string;
  trackGuestId?: string | null;
}

export function EventDetailsSection({
  content,
  theme,
  variant,
  trackWeddingEventId,
  trackGuestId,
}: EventDetailsSectionProps) {
  const ref = useReveal();

  const hasCeremony =
    content.venue_name || content.venue_address || content.ceremony_time;
  const hasReception =
    variant !== "a" &&
    (content.reception_venue || content.reception_address || content.reception_time);

  if (!hasCeremony && !hasReception) return null;

  const overrides = {
    googleMapsUrlOverride: content.maps_url_override,
    appleMapsUrlOverride: content.apple_maps_url_override,
    wazeUrlOverride: content.waze_url_override,
  };

  return (
    <section ref={ref} className="w-full px-6 py-28 sm:py-40">
      <div className="mx-auto w-full max-w-4xl text-center">
        <p
          className="text-[11px] tracking-[0.5em] uppercase mb-16"
          style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
          data-reveal
        >
          Detalles del Evento
        </p>

        <div className="flex flex-col gap-24">
          {hasCeremony && (
            <EventBlock
              label="Ceremonia"
              venue={content.venue_name}
              address={content.venue_address}
              lat={content.venue_lat}
              lng={content.venue_lng}
              time={content.ceremony_time}
              delay={100}
              theme={theme}
              trackWeddingEventId={trackWeddingEventId}
              trackGuestId={trackGuestId}
              {...overrides}
            />
          )}
          {hasReception && (
            <EventBlock
              label="Recepción"
              venue={content.reception_venue}
              address={content.reception_address}
              lat={content.reception_lat}
              lng={content.reception_lng}
              time={content.reception_time}
              delay={200}
              theme={theme}
              {...overrides}
            />
          )}
        </div>
      </div>
    </section>
  );
}

interface EventBlockProps {
  label: string;
  venue?: string;
  address?: string;
  lat?: string;
  lng?: string;
  time?: string;
  delay: number;
  theme: ResolvedTheme;
  googleMapsUrlOverride?: string;
  appleMapsUrlOverride?: string;
  wazeUrlOverride?: string;
  trackWeddingEventId?: string;
  trackGuestId?: string | null;
}

function EventBlock({
  label,
  venue,
  address,
  lat,
  lng,
  time,
  delay,
  theme,
  googleMapsUrlOverride,
  appleMapsUrlOverride,
  wazeUrlOverride,
  trackWeddingEventId,
  trackGuestId,
}: EventBlockProps) {
  return (
    <div
      className="flex flex-col items-center"
      data-reveal
      data-delay={String(delay) as "100" | "200" | "300" | "400" | "500" | "600"}
    >
      <p
        className="text-[10px] uppercase mb-7"
        style={{
          color: "var(--accent)",
          fontFamily: "var(--font-sans)",
          letterSpacing: "0.45em",
          paddingLeft: "0.45em",
        }}
      >
        {label}
      </p>

      {venue && (
        <p
          className="whitespace-pre-line"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(2.4rem, 7vw, 4rem)",
            lineHeight: 1.04,
            color: "var(--heading)",
          }}
        >
          {venue}
        </p>
      )}

      {address && (
        <p
          className="mt-5 max-w-md text-sm leading-relaxed"
          style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}
        >
          {address}
        </p>
      )}

      {time && (
        <p
          className="mt-6"
          style={{
            fontFamily: "var(--font-serif)",
            fontStyle: "italic",
            fontSize: "clamp(1.5rem, 4vw, 2.2rem)",
            color: "var(--text)",
          }}
        >
          {time}
        </p>
      )}

      {address && (
        <div className="mt-9">
          <MapLinks
            address={address}
            lat={lat}
            lng={lng}
            triggerVariant="pill"
            googleMapsUrlOverride={googleMapsUrlOverride}
            appleMapsUrlOverride={appleMapsUrlOverride}
            wazeUrlOverride={wazeUrlOverride}
            accentColor={theme.accent_color}
            textColor={theme.text_color}
            trackWeddingEventId={trackWeddingEventId}
            trackGuestId={trackGuestId}
          />
        </div>
      )}
    </div>
  );
}
