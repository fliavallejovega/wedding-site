"use client";

import Image from "next/image";

/**
 * Memories — réplica del "Diseño Memories" (invitación vertical, look papel).
 * Crema + verde olivo, nombres en cursiva, fotos con borde rasgado (clip-path
 * orgánico nítido). Todo animado: reveals al hacer scroll (nítidos, sin blur,
 * vía la clase .mem-anim del root), íconos que flotan, fotos con zoom al hover.
 * Colores vía CSS vars del tema → configurable desde el admin.
 */

import { useCallback, useEffect, useState } from "react";
import {
  Church,
  Wine,
  UtensilsCrossed,
  Disc3,
  MapPin,
  Music,
  Camera as InstagramIcon,
  GlassWater,
  Gift,
  Car,
  type LucideIcon,
} from "lucide-react";
import { getArrivalBlocks } from "@/lib/invitation/arrival-content";
import { useReveal } from "@/hooks/use-reveal";
import { useInViewOnce } from "@/hooks/use-in-view-once";
import { MapLinks } from "@/components/invitations/map-links";
import { MemPartyToggle } from "./mem-party-toggle";
import { MemoriesCalendar } from "./memories-calendar";
import { MemLetters, MemWords, MemLiveSection, MemLiveLayer } from "./memories-motion";
import { NaturalTornFrame } from "./natural-torn-frame";
import type { InvitationContent } from "@/modules/invitation/queries";
import {
  getMemoriesBrideParentsLabel,
  getMemoriesGroomParentsLabel,
  hasMemoriesParentsContent,
  isMemoriesLoveMessageVisible,
  resolveMemoriesLoveNarrative,
  resolveMemoriesParentsHeadingLines,
} from "@/lib/invitation/memories-parents";
import { parseWeddingDate } from "@/lib/invitation/parse-wedding-date";
import { cn } from "@/lib/utils";

/**
 * Carrusel con Ken Burns permanente: apila las imágenes, hace crossfade cada
 * `interval` ms y cada foto tiene un zoom/paneo lento e infinito (variantes kb-*).
 */
export function KenBurnsCarousel({
  images,
  interval = 5000,
  seed = 0,
  className = "",
  priority = false,
}: {
  images: string[];
  interval?: number;
  seed?: number;
  className?: string;
  /** Primera imagen eager (hero / LCP). */
  priority?: boolean;
}) {
  const [i, setI] = useState(0);
  const list = images.length ? images : [];
  const { ref, visible } = useInViewOnce(0.06, "0px 0px 15% 0px");

  useEffect(() => {
    if (!visible || list.length <= 1) return;
    const id = setInterval(() => setI((p) => (p + 1) % list.length), interval);
    return () => clearInterval(id);
  }, [list.length, interval, visible]);

  if (!list.length) return null;

  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`mem-kb-wrap absolute inset-0 overflow-hidden${visible ? " mem-kb-active" : ""} ${className}`}
    >
      {list.map((src, idx) => (
        // All images stay mounted with stable keys so React transitions opacity
        // on existing DOM nodes → simultaneous fade-out + fade-in crossfade.
        <div
          key={src}
          className="absolute inset-0 transition-opacity duration-[1400ms] ease-in-out"
          style={{ opacity: idx === i ? 1 : 0 }}
          {...(idx !== i ? { "data-kb-inactive": "" } : {})}
        >
          <Image
            src={src}
            alt=""
            fill
            sizes="(max-width: 640px) 480px, (max-width: 1024px) 600px, 760px"
            loading={priority && idx === 0 ? "eager" : "lazy"}
            priority={priority && idx === 0}
            className={`kb kb-${(idx + seed) % 4} object-cover`}
            draggable={false}
          />
        </div>
      ))}
    </div>
  );
}

export function TornPhoto({ images, ratio = "3/4", seed = 1 }: { images: string[]; ratio?: string; seed?: number }) {
  const ref = useReveal(0.05);
  if (!images.length) return null;
  return (
    <section ref={ref} className="w-full px-2 py-3 mem-touchable">
      <div data-reveal-scale className="mem-photo-lift relative w-full" style={{ aspectRatio: ratio }}>
        <NaturalTornFrame
          variant={seed % 2 === 0 ? "photo-a" : "photo-b"}
          className="absolute inset-0"
          warmGrade
        >
          <KenBurnsCarousel images={images} seed={seed} />
        </NaturalTornFrame>
      </div>
    </section>
  );
}

/* ── Primitivas ─────────────────────────────────────────────────────────────── */

function serif(size: string, weight = 400): React.CSSProperties {
  return { fontFamily: "var(--font-display)", fontWeight: weight, fontSize: size, color: "var(--heading)" };
}
function sans(): React.CSSProperties {
  return { fontFamily: "var(--font-sans)" };
}

function Kicker({ children, color = "var(--accent)" }: { children: React.ReactNode; color?: string }) {
  return (
    <p className="text-[13px] tracking-[0.28em] uppercase" style={{ ...sans(), color }} data-reveal>
      {children}
    </p>
  );
}

/** Icono de línea: entra con reveal (L1), flota en bucle (L2) y reacciona al
 *  hover del bloque escalando+girando (L3). Cada animación en su capa para que
 *  no choquen los transform. */
function LineIcon({ Icon, size = 32 }: { Icon: LucideIcon; size?: number }) {
  return (
    <span className="inline-flex" data-reveal-scale>
      <span className="floaty inline-flex">
        <span className="inline-flex transition-transform duration-500 ease-out group-hover:scale-125 group-hover:rotate-[6deg]">
          <Icon size={size} strokeWidth={1.5} style={{ color: "var(--heading)" }} aria-hidden />
        </span>
      </span>
    </span>
  );
}

/* ── 1 · Hero ───────────────────────────────────────────────────────────────── */

export function MemHero({ images }: { images: string[] }) {
  const ref = useReveal(0.05);

  return (
    <section ref={ref} className="mem-hero-wrap w-full">
      <div className="relative w-full" style={{ aspectRatio: "3/4.1" }}>
        <NaturalTornFrame variant="hero-bottom" className="absolute inset-0" warmGrade>
          {images.length ? (
            <KenBurnsCarousel images={images} seed={0} priority />
          ) : (
            <div className="absolute inset-0" style={{ backgroundColor: "var(--accent-soft)" }} />
          )}
        </NaturalTornFrame>
        <div className="mem-hero-logo-wrap pointer-events-none" aria-hidden>
          <Image
            src="/logo-boda-white.svg"
            alt=""
            width={702}
            height={552}
            className="mem-hero-logo"
            priority
          />
        </div>
        <div className="mem-hero-shimmer pointer-events-none" aria-hidden />
      </div>
    </section>
  );
}

/* ── 2 · Countdown ──────────────────────────────────────────────────────────── */

export { MemCountdown, type MemCountdownProps } from "./mem-countdown";

/* ── 3 · Fecha ──────────────────────────────────────────────────────────────── */

/* ── 3 · Fecha (calendario mensual) ─────────────────────────────────────────── */

export { MemoriesCalendar as MemDateRow };

/** Tamaños legibles en móvil — secciones Memories */
const MEM_SECTION_TITLE_SIZE = "clamp(2rem, 7.5vw, 2.75rem)";
const MEM_EVENT_BLOCK_LINE_SIZE = "clamp(1.36rem, 5.525vw, 1.7rem)";
const MEM_PARENTS_HEADING_SIZE = "clamp(1.65rem, 6.2vw, 2.35rem)";
const MEM_SECTION_BODY_CLASS = "text-[clamp(1.0625rem,4.2vw,1.3125rem)] leading-relaxed";
const MEM_SECTION_ICON_SIZE = 48;
const MEM_EVENT_BLOCK_ICON_SIZE = 58;
const MEM_ARRIVAL_ICON_SIZE = 44;
const MEM_SECTION_KICKER_CLASS = "mt-2.5 text-[15px] tracking-[0.34em] uppercase";
const MEM_ARRIVAL_LABEL_CLASS = "mb-2.5 text-[13px] uppercase tracking-[0.18em]";

const EVENT_ICONS = { church: Church, wine: Wine } as const;
export type EventIconKey = keyof typeof EVENT_ICONS;

export function MemEventBlock({
  icon,
  title,
  lines,
  address,
  lat,
  lng,
  googleMapsUrlOverride,
  appleMapsUrlOverride,
  wazeUrlOverride,
  partyToggle,
}: {
  icon: EventIconKey;
  title: string;
  lines: string[];
  address?: string;
  lat?: string;
  lng?: string;
  googleMapsUrlOverride?: string;
  appleMapsUrlOverride?: string;
  wazeUrlOverride?: string;
  /** Render el toggle Sí/No de asistencia a la fiesta bajo el botón de mapa. */
  partyToggle?: { initialAttendsParty: boolean | null };
}) {
  const Icon = EVENT_ICONS[icon];
  if (!title && lines.length === 0) return null;
  return (
    <MemLiveSection className="group w-full px-6 py-12 text-center">
      <MemLiveLayer delay={0}>
        <div className="mb-4 flex justify-center"><LineIcon Icon={Icon} size={MEM_EVENT_BLOCK_ICON_SIZE} /></div>
      </MemLiveLayer>
      <MemLiveLayer delay={100}>
        <MemLetters
          as="h3"
          className="mem-zoom mem-title-glow mb-2"
          style={serif(MEM_SECTION_TITLE_SIZE, 600)}
          stagger={32}
        >
          {title}
        </MemLetters>
      </MemLiveLayer>
      <MemLiveLayer delay={180}>
        <span className="mem-section-line mb-5" aria-hidden />
      </MemLiveLayer>
      <MemLiveLayer delay={240}>
        <div className="mx-auto max-w-sm space-y-3">
          {lines.map((l, i) => (
            <p
              key={i}
              className="whitespace-pre-line"
              style={{ fontFamily: "var(--font-display)", color: "var(--heading)", fontSize: MEM_EVENT_BLOCK_LINE_SIZE, lineHeight: 1.3, fontWeight: 500 }}
            >
              {l}
            </p>
          ))}
        </div>
      </MemLiveLayer>
      <div className="mem-map-cta relative z-10 mt-6">
        <MapLinks
          address={address ?? ""}
          lat={lat}
          lng={lng}
          googleMapsUrlOverride={googleMapsUrlOverride}
          triggerLabel="CÓMO LLEGAR"
          triggerVariant="memories"
          suppressReveal
          appleMapsUrlOverride={appleMapsUrlOverride}
          wazeUrlOverride={wazeUrlOverride}
        />
        {partyToggle && <MemPartyToggle initialAttendsParty={partyToggle.initialAttendsParty} />}
      </div>
    </MemLiveSection>
  );
}

/* ── Llegada: estacionamiento + transporte ─────────────────────────────────── */

export function MemArrivalSection({ content }: { content: InvitationContent }) {
  const blocks = getArrivalBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <MemLiveSection className="w-full px-6 py-10 text-center">
      <MemLiveLayer delay={0}>
        <div className="mb-4 flex justify-center">
          <LineIcon Icon={Car} size={MEM_ARRIVAL_ICON_SIZE} />
        </div>
      </MemLiveLayer>
      <MemLiveLayer delay={80}>
        <MemLetters
          as="h3"
          className="mem-title-glow mb-4"
          style={serif(MEM_SECTION_TITLE_SIZE, 600)}
          stagger={28}
        >
          Cómo llegar
        </MemLetters>
      </MemLiveLayer>
      <MemLiveLayer delay={160}>
        <span className="mem-section-line mb-6" aria-hidden />
      </MemLiveLayer>
      <div className="mx-auto max-w-md space-y-6">
        {blocks.map((block, index) => (
          <MemLiveLayer key={block.id} delay={220 + index * 80}>
            <div>
              <p
                className={MEM_ARRIVAL_LABEL_CLASS}
                style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}
              >
                {block.label}
              </p>
              <MemLetters
                as="p"
                className={MEM_SECTION_BODY_CLASS}
                style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}
                stagger={16}
              >
                {block.text}
              </MemLetters>
            </div>
          </MemLiveLayer>
        ))}
      </div>
    </MemLiveSection>
  );
}

export function MemVenueExterior({
  imageUrl,
  enabled = true,
}: {
  imageUrl?: string;
  enabled?: boolean;
}) {
  const src = imageUrl?.trim();
  if (!enabled || !src) return null;

  return (
    <MemLiveSection className="w-full px-6 py-8">
      <MemLiveLayer delay={0}>
        <MemLetters
          as="p"
          className="mb-4 text-center text-[12px] uppercase tracking-[0.2em]"
          style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}
          stagger={20}
        >
          El lugar
        </MemLetters>
      </MemLiveLayer>
      <MemLiveLayer delay={120}>
        <div className="relative mx-auto aspect-[16/10] max-w-md overflow-hidden rounded-2xl shadow-md">
          <Image
            src={src}
            alt="Exterior del local"
            fill
            sizes="(max-width: 640px) 100vw, 448px"
            className="object-cover"
          />
        </div>
      </MemLiveLayer>
    </MemLiveSection>
  );
}

/* ── 7 · Timeline ───────────────────────────────────────────────────────────── */

const TIMELINE_ICONS: LucideIcon[] = [MapPin, Church, GlassWater, UtensilsCrossed, Disc3];

export function MemTimeline({ content }: { content: InvitationContent }) {
  const ref = useReveal();
  const items = (content.gx_schedule ?? []).filter((s) => s.time?.trim() || s.title?.trim());
  if (items.length === 0) return null;
  return (
    <section ref={ref} className="relative w-full px-6 py-12">
      <span className="mem-timeline-rail" data-reveal aria-hidden />
      <div className="relative mx-auto flex max-w-xs flex-col gap-10">
        {items.map((it, i) => (
          <div
            key={i}
            className="mem-timeline-item mem-touchable flex flex-col items-center text-center"
            data-reveal-scale
            style={{ transitionDelay: `${i * 120}ms` }}
          >
            <div className="mb-2"><LineIcon Icon={TIMELINE_ICONS[i % TIMELINE_ICONS.length]} size={30} /></div>
            {it.time && (
              <MemLetters as="p" style={serif("1.3rem", 500)} stagger={25}>
                {it.time}
              </MemLetters>
            )}
            {it.title && (
              <MemLetters
                as="p"
                className="mt-1 text-[15px]"
                style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}
                stagger={20}
              >
                {it.title}
              </MemLetters>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Mensaje de amor y padres ───────────────────────────────────────────────── */

function parseLoveMessage(raw: string): { quote: string; signature: string } {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const attIndex = lines.findIndex((line) => /^Att\.?$/i.test(line.trim()));
  const signatureIndex = lines.findIndex((line) =>
    /^(con todo nuestro amor|att\.?)$/i.test(line.trim())
  );
  const splitAt = attIndex >= 0 ? attIndex : signatureIndex;
  if (splitAt === -1) {
    return { quote: raw.trim(), signature: "" };
  }
  return {
    quote: lines.slice(0, splitAt).join("\n").trim(),
    signature: lines.slice(splitAt).join("\n").trim(),
  };
}

const MEM_PARENT_NAME_SIZE = "clamp(1.12rem, 4.4vw, 1.6rem)";

function ParentSide({
  label,
  names,
  baseDelay,
}: {
  label: string;
  names: string[];
  baseDelay: number;
}) {
  return (
    <div className="mem-parents-panel__side">
      <MemLetters
        as="p"
        className="mem-parents-panel__label"
        style={{ ...sans(), color: "var(--text-muted)" }}
        stagger={20}
      >
        {label}
      </MemLetters>
      <ul className="mem-parents-panel__names">
        {names.map((name, i) => (
          <li key={name} className="mem-parents-panel__name-item">
            {i > 0 ? <span className="mem-parents-panel__name-sep" aria-hidden /> : null}
            <MemLetters
              as="p"
              singleLine
              className="mem-parents-panel__name mem-parent-name mem-title-glow"
              style={{
                ...serif(MEM_PARENT_NAME_SIZE, 600),
                transitionDelay: `${baseDelay + i * 130}ms`,
              }}
              stagger={20}
            >
              {name}
            </MemLetters>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MemLoveAndParents({ content }: { content: InvitationContent }) {
  const showLoveMessage = isMemoriesLoveMessageVisible(content);
  const showParents = hasMemoriesParentsContent(content);

  if (!showLoveMessage && !showParents) return null;

  const message = resolveMemoriesLoveNarrative(content);
  const { quote, signature } = parseLoveMessage(message);
  const brideParents = [content.bride_parent_1, content.bride_parent_2].filter(
    (n): n is string => Boolean(n?.trim())
  );
  const groomParents = [content.groom_parent_1, content.groom_parent_2].filter(
    (n): n is string => Boolean(n?.trim())
  );
  const hasBrideParents = brideParents.length > 0;
  const hasGroomParents = groomParents.length > 0;
  const parentHeadingLines = resolveMemoriesParentsHeadingLines(content);
  const brideLabel = getMemoriesBrideParentsLabel(content);
  const groomLabel = getMemoriesGroomParentsLabel(content);

  return (
    <MemLiveSection className="w-full px-6 py-16 text-center">
      {showLoveMessage ? (
        <MemLiveLayer delay={0}>
          <blockquote className="mem-love-quote">
            <div className="mem-love-quote__body">
              <MemWords
                className="mem-love-quote__text"
                style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}
                stagger={42}
                preserveLines
              >
                {quote}
              </MemWords>
            </div>
            {signature ? (
              <MemWords
                as="p"
                className="mem-love-quote__signature"
                style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}
                stagger={42}
                preserveLines
              >
                {signature}
              </MemWords>
            ) : null}
          </blockquote>
        </MemLiveLayer>
      ) : null}

      {showParents && parentHeadingLines.length > 0 ? (
        <>
          <MemLiveLayer delay={showLoveMessage ? 200 : 0}>
            <h2
              aria-label={parentHeadingLines.join(" ")}
              className={`mem-zoom mem-title-glow mem-parents-heading ${showLoveMessage ? "mt-14" : ""}`}
              style={{ ...serif(MEM_PARENTS_HEADING_SIZE, 600), letterSpacing: "0.06em" }}
            >
              {parentHeadingLines.map((line, i) => (
                <MemLetters
                  key={`${line}-${i}`}
                  as="span"
                  className={i > 0 ? "mt-1 block" : "block"}
                  singleLine
                  style={{ ...serif(MEM_PARENTS_HEADING_SIZE, 600), letterSpacing: "0.06em" }}
                  stagger={34}
                >
                  {line}
                </MemLetters>
              ))}
            </h2>
            <div className="mem-parents-flourish" aria-hidden>
              <span className="mem-parents-flourish__line" />
              <span className="mem-parents-flourish__gem">✦</span>
              <span className="mem-parents-flourish__line" />
            </div>
          </MemLiveLayer>

          {(hasBrideParents || hasGroomParents) && (
            <MemLiveLayer
              delay={showLoveMessage ? 300 : 120}
              className="mem-parents-panel-wrap"
            >
              <div
                className={`mem-parents-panel${
                  hasBrideParents && hasGroomParents ? "" : " mem-parents-panel--single"
                }`}
              >
                {hasBrideParents ? (
                  <ParentSide label={brideLabel} names={brideParents} baseDelay={0} />
                ) : null}
                {hasBrideParents && hasGroomParents ? (
                  <span className="mem-parents-panel__rule" aria-hidden />
                ) : null}
                {hasGroomParents ? (
                  <ParentSide label={groomLabel} names={groomParents} baseDelay={120} />
                ) : null}
              </div>
            </MemLiveLayer>
          )}
        </>
      ) : null}
    </MemLiveSection>
  );
}

/* ── Paleta de colores (vestimenta — solo boda religiosa) ───────────────────── */

const DEFAULT_DRESS_PALETTE: { hex: string; label?: string }[] = [
  { hex: "#6E1F2E", label: "Vino" },
  { hex: "#4F3B2B", label: "Café" },
  { hex: "#5C6A4E", label: "Olivo" },
  { hex: "#6E8543", label: "Verde" },
  { hex: "#98A589", label: "Sage" },
  { hex: "#C68B6F", label: "Terracota" },
  { hex: "#D9C4B1", label: "Arena" },
  { hex: "#CBC3C0", label: "Taupe" },
];

export function MemPalette({
  content,
  className = "w-full px-6 py-16 text-center",
}: {
  content: InvitationContent;
  /** El hub reutiliza la sección con menos padding vertical. */
  className?: string;
}) {
  // Diferenciación: en boda civil NO se muestra.
  if (content.wedding_kind === "civil") return null;

  const swatches = content.dress_code_palette?.length ? content.dress_code_palette : DEFAULT_DRESS_PALETTE;
  const text =
    content.dress_code_description?.trim() ||
    "Para nuestra boda religiosa hemos elegido esta paleta. Te invitamos con cariño a inspirarte en estos colores para tu vestimenta y acompañarnos ese día.";

  return (
    <MemLiveSection className={className}>
      <MemLiveLayer delay={0}>
        <MemLetters
          as="h3"
          className="mem-zoom mem-title-glow"
          style={{ ...serif(MEM_SECTION_TITLE_SIZE, 600), letterSpacing: "0.08em" }}
          stagger={28}
        >
          PALETA DE COLORES
        </MemLetters>
        <MemLetters
          as="p"
          className={MEM_SECTION_KICKER_CLASS}
          style={{ ...sans(), color: "var(--text-muted)" }}
          stagger={20}
        >
          Inspiración
        </MemLetters>
      </MemLiveLayer>

      <MemLiveLayer delay={160}>
        <MemWords
          className={`mx-auto mt-7 max-w-md ${MEM_SECTION_BODY_CLASS}`}
          style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}
          stagger={50}
        >
          {text}
        </MemWords>
      </MemLiveLayer>

      <MemLiveLayer delay={280}>
        <PaletteSwatches swatches={swatches} />
      </MemLiveLayer>
    </MemLiveSection>
  );
}

function chunkPaletteRows<T>(items: T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += columns) {
    rows.push(items.slice(i, i + columns));
  }
  return rows;
}

function PaletteSwatches({
  swatches,
}: {
  swatches: { hex: string; label?: string }[];
}) {
  const rows = chunkPaletteRows(swatches, 3);
  let swatchIndex = 0;

  return (
    <div className="mem-palette-swatches mx-auto mt-10 flex w-full max-w-[22.5rem] flex-col items-center gap-y-8">
      {rows.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className="flex w-full items-start justify-center gap-x-7"
        >
          {row.map((s) => {
            const index = swatchIndex++;
            return (
              <Swatch key={`${s.hex}-${index}`} hex={s.hex} label={s.label} index={index} />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Swatch({
  hex,
  label,
  index,
}: {
  hex: string;
  label?: string;
  index: number;
}) {
  return (
    <div
      className="mem-swatch flex flex-col items-center"
      data-reveal-scale
      style={{ transitionDelay: `${index * 70}ms` }}
      aria-hidden
    >
      <span
        className="floaty mem-swatch__float inline-flex"
        style={{ animationDelay: `${(index % 4) * 0.4}s` }}
      >
        <span
          className="mem-swatch__dot block rounded-full shadow-sm ring-1 ring-black/5"
          style={{
            width: "clamp(64px, 18vw, 88px)",
            height: "clamp(64px, 18vw, 88px)",
            backgroundColor: hex,
          }}
        />
      </span>
      {label ? (
        <span
          className="mem-swatch__label mt-2.5 text-[13px] tracking-[0.1em] uppercase"
          style={{ ...sans(), color: "var(--text-muted)" }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

/* ── Sugerencia de regalo (lluvia de sobres) ────────────────────────────────── */

export function MemGift({ content }: { content: InvitationContent }) {
  const text =
    content.gift_note?.trim() ||
    "Tu presencia es nuestro mejor regalo. Si deseas tener un detalle con nosotros, lo recibiremos con mucho cariño en una lluvia de sobres. ¡Todo suma!";

  return (
    <MemLiveSection className="group w-full px-6 py-14 text-center">
      <MemLiveLayer delay={0}>
        <div className="mb-4 flex justify-center"><LineIcon Icon={Gift} size={MEM_SECTION_ICON_SIZE} /></div>
      </MemLiveLayer>
      <MemLiveLayer delay={100}>
        <MemLetters
          as="h3"
          className="mem-zoom mem-title-glow"
          style={{ ...serif(MEM_SECTION_TITLE_SIZE, 600), letterSpacing: "0.06em" }}
          stagger={26}
        >
          SUGERENCIA DE REGALO
        </MemLetters>
        <span className="mem-section-line mb-6 mt-2" aria-hidden />
      </MemLiveLayer>
      <MemLiveLayer delay={200}>
        <MemWords
          className={`mx-auto max-w-md ${MEM_SECTION_BODY_CLASS}`}
          style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}
          stagger={48}
        >
          {text}
        </MemWords>
      </MemLiveLayer>
      <MemLiveLayer delay={340}>
        <p className="mem-cta-shimmer mt-7 inline-block rounded-full px-8 py-2.5 text-[15px] tracking-[0.18em] uppercase mem-touchable transition-transform duration-300 active:scale-95" style={{ ...sans(), backgroundColor: "var(--accent-soft)", color: "var(--heading)" }}>
          <MemLetters as="span" stagger={18}>Lluvia de sobres</MemLetters>
        </p>
      </MemLiveLayer>

      {content.gift_qr_url && (
        <MemLiveLayer delay={420}>
          <div className="mt-7 inline-block bg-white p-3" style={{ border: "1px solid var(--divider)" }} data-reveal-scale>
            <Image
              src={content.gift_qr_url}
              alt="Código QR de regalo"
              width={176}
              height={176}
              className="object-contain"
            />
          </div>
        </MemLiveLayer>
      )}
    </MemLiveSection>
  );
}

/* ── 9 · Instagram ──────────────────────────────────────────────────────────── */

export function MemInstagram({ handle, text }: { handle?: string; text?: string }) {
  const ref = useReveal();
  const clean = handle?.replace(/^@/, "").trim();
  return (
    <section ref={ref} className="w-full px-6 py-12 text-center">
      <div className="mb-3 flex justify-center"><LineIcon Icon={InstagramIcon} size={32} /></div>
      <h3 className="mb-3" style={serif("1.5rem", 600)} data-reveal>Instagram</h3>
      <p className="mx-auto mb-5 max-w-xs text-[16px] leading-relaxed" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }} data-reveal>
        {text || "No nos queremos perder de nada: síguenos y etiqueta el Instagram de la boda para revivir cada momento."}
      </p>
      <a
        href={clean ? `https://instagram.com/${clean}` : "#"}
        target={clean ? "_blank" : undefined}
        rel="noopener noreferrer"
        className="inline-block rounded-full px-7 py-2.5 text-[13px] tracking-[0.18em] uppercase transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
        style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
        data-reveal
      >
        {clean ? `@${clean}` : "Síguenos"}
      </a>
    </section>
  );
}

/* ── 10 · Playlist ──────────────────────────────────────────────────────────── */

export function MemPlaylist({ url, text }: { url?: string; text?: string }) {
  const ref = useReveal();
  return (
    <section ref={ref} className="w-full px-6 py-12 text-center">
      <div className="mb-3 flex justify-center"><LineIcon Icon={Music} size={32} /></div>
      <h3 className="mb-3" style={serif("1.5rem", 600)} data-reveal>Playlist</h3>
      <p className="mx-auto mb-5 max-w-xs text-[16px] leading-relaxed" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }} data-reveal>
        {text || "La fiesta la haces tú: ayúdanos con la música y recomiéndanos esa canción que no puede faltar."}
      </p>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block rounded-full px-7 py-2.5 text-[13px] tracking-[0.18em] uppercase transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
          style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
          data-reveal
        >
          Sugerir canción
        </a>
      )}
    </section>
  );
}
