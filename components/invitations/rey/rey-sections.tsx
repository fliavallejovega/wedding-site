"use client";

/**
 * Rey — réplica del template Squarespace "Rey/Fluid" (look pastel romántico).
 *
 * Paleta por secciones (todo configurable vía CSS vars del tema):
 *   · hero      → verde sage  (--rey-hero)
 *   · secciones → blush       (--bg)
 *   · hotel     → blanco      (--surface)
 *   · cierre/footer → salmón  (--rey-band), texto crema
 *   · títulos/labels/links → terracota (--heading / --accent)
 *
 * Tipografía: serif display (--font-display) para títulos/frases; sans
 * (--font-sans) para labels en mayúsculas, párrafos y links.
 * Animación: fades suaves al entrar (igual que el "fade" del template real).
 */

import { useReveal } from "@/hooks/use-reveal";
import { MapLinks } from "@/components/invitations/map-links";
import type { InvitationContent } from "@/modules/invitation/queries";

const CREAM = "#FCF5EF";

const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function formatDottedDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${m[3]}.${m[2]}.${m[1]}`;
}

function formatLongDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${parseInt(m[3], 10)} de ${MONTHS_ES[parseInt(m[2], 10) - 1] ?? ""} de ${m[1]}`;
}

function splitNames(s: string): [string, string] | null {
  const parts = s.split(/\s+(?:y|&|and|\+)\s+/i);
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
    return [parts[0].trim(), parts[1].trim()];
  }
  return null;
}

/* ── Primitivas ─────────────────────────────────────────────────────────────── */

function Kicker({ children, color = "var(--accent)" }: { children: React.ReactNode; color?: string }) {
  return (
    <p
      className="text-[11px] tracking-[0.28em] uppercase"
      style={{ fontFamily: "var(--font-sans)", color }}
      data-reveal
    >
      {children}
    </p>
  );
}

function serifTitle(size: string): React.CSSProperties {
  return {
    fontFamily: "var(--font-display)",
    fontWeight: 400,
    fontSize: size,
    lineHeight: 1.15,
    color: "var(--heading)",
  };
}

/* ── Header fijo ────────────────────────────────────────────────────────────── */

export function ReyHeader({ content }: { content: InvitationContent }) {
  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-sm"
      style={{ backgroundColor: "color-mix(in srgb, var(--rey-hero) 88%, transparent)" }}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
        <span style={{ ...serifTitle("clamp(1rem, 2.4vw, 1.25rem)"), lineHeight: 1 }}>
          {content.couple_names}
        </span>
        <a
          href="#rsvp"
          className="rounded-sm px-5 py-2 text-[11px] tracking-[0.18em] uppercase transition-opacity hover:opacity-85"
          style={{ backgroundColor: "var(--rey-band)", color: CREAM, fontFamily: "var(--font-sans)" }}
        >
          RSVP
        </a>
      </div>
    </header>
  );
}

/* ── 1 · Hero (verde sage) ──────────────────────────────────────────────────── */

export function ReyHero({ content, image }: { content: InvitationContent; image: string | null }) {
  const ref = useReveal(0.05);
  const names = splitNames(content.couple_names || content.subheadline || "");
  const dotted = content.date_label || formatDottedDate(content.wedding_date);
  const subtitle = content.headline || "¡Nos casamos!";

  return (
    <section
      ref={ref}
      className="relative w-full overflow-hidden px-6 pt-20 pb-24 sm:pt-24 sm:pb-28"
      style={{ backgroundColor: "var(--rey-hero)" }}
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        {dotted && (
          <p
            className="mb-6 text-[11px] tracking-[0.4em] uppercase fade-up-slow is-visible"
            style={{ fontFamily: "var(--font-sans)", color: "var(--heading)" }}
          >
            — {dotted} —
          </p>
        )}

        <h1
          className="fade-up-slow is-visible"
          data-dur="1600"
          style={{ ...serifTitle("clamp(2.8rem, 9vw, 5.5rem)"), lineHeight: 1.05, letterSpacing: "-0.01em" }}
        >
          {names ? `${names[0]} & ${names[1]}` : content.couple_names || content.subheadline}
        </h1>

        {subtitle && (
          <p
            className="mt-4 fade-up-slow is-visible"
            data-dur="1600"
            style={{ fontFamily: "var(--font-display)", fontStyle: "italic", fontSize: "clamp(1.1rem, 3vw, 1.5rem)", color: "var(--heading)", opacity: 0.85 }}
          >
            {subtitle}
          </p>
        )}

        {image && (
          <div className="relative mt-12 w-full overflow-hidden" style={{ aspectRatio: "16/7" }} data-reveal>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}

/* ── Wrapper de sección con fondo configurable ──────────────────────────────── */

function ReySection({
  children,
  bg = "var(--bg)",
  className = "",
}: {
  children: React.ReactNode;
  bg?: string;
  className?: string;
}) {
  const ref = useReveal();
  return (
    <section ref={ref} className={`w-full px-6 py-20 sm:py-28 ${className}`} style={{ backgroundColor: bg }}>
      {children}
    </section>
  );
}

/* ── 2 · Statement ──────────────────────────────────────────────────────────── */

export function ReyStatement({ content }: { content: InvitationContent }) {
  const statement = content.body_quote?.trim() || content.body?.trim();
  if (!statement) return null;
  const note =
    content.body_quote?.trim() && content.body?.trim() && content.body.trim() !== content.body_quote.trim()
      ? content.body.trim()
      : "";

  return (
    <ReySection>
      <div className="mx-auto w-full max-w-2xl text-center">
        {content.subheadline && (
          <div className="mb-6">
            <Kicker>{content.subheadline}</Kicker>
          </div>
        )}
        <p className="fade-up-slow" style={serifTitle("clamp(1.5rem, 3.8vw, 2.3rem)")}>
          {statement}
        </p>
        {note && (
          <p className="mt-8 text-[14px] leading-relaxed" style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }} data-reveal>
            {note}
          </p>
        )}
      </div>
    </ReySection>
  );
}

/* ── 3 · When · Where ───────────────────────────────────────────────────────── */

export function ReyWhenWhere({ content }: { content: InvitationContent }) {
  const dateLine = content.date_label || formatLongDate(content.wedding_date);
  const hasWhen = !!(dateLine || content.ceremony_time || content.reception_time);
  const hasWhere = !!(content.venue_name || content.venue_address);
  if (!hasWhen && !hasWhere) return null;
  const cols = (hasWhen ? 1 : 0) + (hasWhere ? 1 : 0);

  return (
    <ReySection>
      <div className={`mx-auto grid w-full max-w-3xl grid-cols-1 ${cols === 2 ? "sm:grid-cols-2" : ""} gap-y-12 sm:gap-x-16`}>
        {hasWhen && (
          <Column
            label="Cuándo"
            title={dateLine}
            lines={[
              content.ceremony_time && `Ceremonia: ${content.ceremony_time}`,
              content.reception_time && `Recepción: ${content.reception_time}`,
            ].filter(Boolean) as string[]}
          />
        )}
        {hasWhere && (
          <Column
            label="Dónde"
            title={content.venue_name || "El lugar"}
            lines={content.venue_address ? content.venue_address.split("\n") : []}
            map={content.venue_address || content.venue_lat ? { address: content.venue_address, lat: content.venue_lat, lng: content.venue_lng } : undefined}
          />
        )}
      </div>
    </ReySection>
  );
}

function Column({
  label,
  title,
  lines,
  map,
}: {
  label: string;
  title: string;
  lines: string[];
  map?: { address: string; lat?: string; lng?: string };
}) {
  return (
    <div className="flex flex-col items-center text-center" data-reveal>
      <div className="mb-4">
        <Kicker>{label}</Kicker>
      </div>
      <h3 style={serifTitle("clamp(1.4rem, 3.2vw, 1.9rem)")}>{title}</h3>
      {lines.length > 0 && (
        <div className="mt-3 space-y-0.5">
          {lines.map((l, i) => (
            <p key={i} className="text-[14px]" style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }}>
              {l}
            </p>
          ))}
        </div>
      )}
      {map && (
        <div className="mt-4">
          <MapLinks address={map.address} lat={map.lat} lng={map.lng} triggerLabel="Ver mapa +" accentColor="var(--accent)" textColor="var(--text)" />
        </div>
      )}
    </div>
  );
}

/* ── 4 · Accommodations (blanco) ────────────────────────────────────────────── */

export function ReyAccommodations({ content }: { content: InvitationContent }) {
  const hotel = content.gx_hotels?.[0];
  const hasHotel = !!(hotel && hotel.name);
  if (!hasHotel && !content.venue_notes) return null;

  return (
    <ReySection bg="var(--surface)">
      <div className="mx-auto w-full max-w-xl text-center">
        <div className="mb-4">
          <Kicker>Hospedaje</Kicker>
        </div>
        <h3 style={serifTitle("clamp(1.4rem, 3.2vw, 1.9rem)")}>{hasHotel ? hotel!.name : "Recomendaciones"}</h3>
        {hasHotel && hotel!.short_description && (
          <p className="mt-5 text-[14px] leading-relaxed" style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }} data-reveal>
            {hotel!.short_description}
          </p>
        )}
        {!hasHotel && content.venue_notes && (
          <p className="mt-5 text-[14px] leading-relaxed" style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }} data-reveal>
            {content.venue_notes}
          </p>
        )}
        {hasHotel && hotel!.booking_url && (
          <a href={hotel!.booking_url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block text-sm tracking-[0.15em] uppercase transition-opacity hover:opacity-60" style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }} data-reveal>
            Reservar +
          </a>
        )}
      </div>
    </ReySection>
  );
}

/* ── 5 · Registry ───────────────────────────────────────────────────────────── */

export function ReyRegistry({ content }: { content: InvitationContent }) {
  if (!content.gift_qr_url && !content.gift_note) return null;

  return (
    <ReySection>
      <div className="mx-auto w-full max-w-xl text-center">
        <h3 className="mb-5" style={serifTitle("clamp(1.5rem, 3.4vw, 2rem)")} data-reveal>
          Mesa de regalos
        </h3>
        {content.gift_note && (
          <p className="mb-8 text-[14px] leading-relaxed" style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }} data-reveal>
            {content.gift_note}
          </p>
        )}
        {content.gift_qr_url && (
          <div className="inline-block bg-white p-3" style={{ border: "1px solid var(--divider)" }} data-reveal>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={content.gift_qr_url} alt="Código QR de la mesa de regalos" className="h-44 w-44 object-contain" />
          </div>
        )}
      </div>
    </ReySection>
  );
}

/* ── 6 · Closing (banda salmón) ─────────────────────────────────────────────── */

export function ReyClosing({ content }: { content: InvitationContent }) {
  const ref = useReveal();
  const message = content.closing_message?.trim() || "Esperamos contar contigo en este día tan especial.";

  return (
    <section ref={ref} className="w-full px-6 py-28 sm:py-36" style={{ backgroundColor: "var(--rey-band)" }}>
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <h2 className="fade-up-slow" style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: "clamp(2rem, 5.5vw, 3.4rem)", lineHeight: 1.2, color: CREAM }}>
          {message}
        </h2>
        <a
          href="#rsvp"
          className="mt-10 rounded-sm px-10 py-3.5 text-[11px] tracking-[0.22em] uppercase transition-opacity hover:opacity-90"
          style={{ backgroundColor: CREAM, color: "var(--rey-band)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          RSVP
        </a>
      </div>
    </section>
  );
}

/* ── 7 · Footer (banda salmón) ──────────────────────────────────────────────── */

export function ReyFooter({ content }: { content: InvitationContent }) {
  const ref = useReveal();
  const dateLine = content.date_label || formatLongDate(content.wedding_date);

  return (
    <footer ref={ref} className="w-full px-6 pb-14 pt-10" style={{ backgroundColor: "var(--rey-band)" }}>
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-2 text-center" data-reveal>
        <p style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: "clamp(1.2rem, 3.2vw, 1.6rem)", color: CREAM }}>
          {content.couple_names}
        </p>
        {dateLine && (
          <p className="text-[10px] tracking-[0.25em] uppercase" style={{ fontFamily: "var(--font-sans)", color: CREAM, opacity: 0.85 }}>
            {dateLine}
          </p>
        )}
      </div>
    </footer>
  );
}
