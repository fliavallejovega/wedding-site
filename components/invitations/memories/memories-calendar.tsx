"use client";

import { MemLetters, MemLiveLayer, MemLiveSection } from "./memories-motion";
import { buildMonthGrid } from "@/lib/invitation/build-month-grid";
import type { InvitationContent } from "@/modules/invitation/queries";

const CREAM = "#FBF8F0";

function CalendarWeddingRing() {
  return (
    <svg
      viewBox="0 0 40 40"
      overflow="visible"
      style={{ overflow: "visible" }}
      className="mem-cal-wedding-ring pointer-events-none absolute z-0"
      aria-hidden
    >
      {/* Ring band */}
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.35"
        className="mem-cal-wedding-ring__band"
      />
      {/* Inner edge */}
      <circle
        cx="20"
        cy="20"
        r="14.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.55"
        className="mem-cal-wedding-ring__inner"
      />
      {/* Diamond solitaire: crown + pavilion + sparkles */}
      <g className="mem-cal-wedding-ring__gem">
        {/* Crown pentagon: tip → table-right → girdle-right → girdle-left → table-left */}
        <polygon
          points="20,-6 22.5,-2 25,3 15,3 17.5,-2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="miter"
        />
        {/* Table cut (flat top of diamond) */}
        <line x1="17.5" y1="-2" x2="22.5" y2="-2" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        {/* Pavilion (bottom V into the ring setting) */}
        <line x1="15" y1="3" x2="20" y2="6.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        <line x1="25" y1="3" x2="20" y2="6.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        {/* Crown facets */}
        <line x1="20" y1="-6" x2="20" y2="3" stroke="currentColor" strokeWidth="0.5" />
        <line x1="15" y1="3" x2="20" y2="-2" stroke="currentColor" strokeWidth="0.45" />
        <line x1="25" y1="3" x2="20" y2="-2" stroke="currentColor" strokeWidth="0.45" />
        {/* Sparkle: top */}
        <line x1="20" y1="-9" x2="20" y2="-7" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        {/* Sparkle: upper-left diagonal */}
        <line x1="10" y1="-5" x2="13" y2="-2.5" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        {/* Sparkle: upper-right diagonal */}
        <line x1="30" y1="-5" x2="27" y2="-2.5" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        {/* Sparkle: left horizontal */}
        <line x1="6.5" y1="3" x2="12" y2="3" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
        {/* Sparkle: right horizontal */}
        <line x1="28" y1="3" x2="33.5" y2="3" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function MemoriesCalendar({ content }: { content: InvitationContent }) {
  const grid = buildMonthGrid(content.wedding_date);

  if (!grid) return null;

  return (
    <MemLiveSection className="w-full px-6 py-12 text-center">
      <MemLiveLayer delay={0}>
        <MemLetters
          as="p"
          className="mem-zoom mx-auto mb-8 max-w-sm"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(1.4rem, 5.5vw, 1.9rem)",
            lineHeight: 1.35,
            color: "var(--text)",
            fontWeight: 500,
          }}
          stagger={32}
        >
          {content.memories_calendar_intro}
        </MemLetters>
      </MemLiveLayer>

      <MemLiveLayer delay={140}>
      <div
        className="mem-cal-card mem-cal-card--float mem-zoom group/card relative mx-auto max-w-[min(100%,22rem)] overflow-hidden rounded-t-[1.75rem] px-6 pb-9 pt-8 shadow-[0_20px_50px_rgba(60,55,40,0.22)]"
        style={{ backgroundColor: "var(--heading)", color: CREAM }}
      >
        {/* brillo ambiental */}
        <div
          className="mem-cal-shimmer pointer-events-none absolute inset-0 opacity-40"
          aria-hidden
        />

        <div className="relative">
          <MemLetters
            as="p"
            className="mem-cal-title mb-2 text-[clamp(1.25rem,5vw,1.5rem)] tracking-[0.38em]"
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 600,
              color: CREAM,
            }}
            stagger={30}
          >
            EL GRAN DÍA
          </MemLetters>

          <div
            data-reveal
            className="mem-cal-rule mx-auto mb-5 h-px w-12 origin-center"
            style={{
              background: `linear-gradient(90deg, transparent, ${CREAM}88, transparent)`,
              transitionDelay: "0.18s",
            }}
            aria-hidden
          />

          <p
            data-reveal
            className="mem-cal-month mb-7 text-[clamp(0.85rem,3.2vw,0.95rem)] tracking-[0.28em]"
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 500,
              fontStyle: "italic",
              color: CREAM,
              opacity: 0.92,
              transitionDelay: "0.26s",
            }}
          >
            {grid.monthLabel} {grid.yearLabel}
          </p>

          <div data-reveal className="mem-cal-grid">
            <div className="mb-3 grid grid-cols-7 gap-y-1">
              {grid.weekdayLabels.map((label) => (
                <span
                  key={label}
                  className="mem-cal-weekday text-center text-[10px] tracking-[0.16em] opacity-75"
                  style={{ fontFamily: "var(--font-sans)" }}
                >
                  {label}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1.5">
              {grid.cells.map((cell, i) => {
                const isWedding = cell.day === grid.weddingDay;
                const cellIndex = cell.day ?? i;

                if (cell.day === null) {
                  return <div key={i} className="h-9" aria-hidden />;
                }

                return (
                  <button
                    key={i}
                    type="button"
                    className={`mem-cal-cell relative flex h-9 w-full items-center justify-center rounded-full border-0 bg-transparent p-0 ${isWedding ? "mem-cal-cell--wedding" : ""}`}
                    style={{
                      color: CREAM,
                      ["--cell-i" as string]: cellIndex,
                      cursor: isWedding ? "default" : "default",
                    }}
                    aria-label={isWedding ? `Día de la boda, ${cell.day}` : `Día ${cell.day}`}
                    tabIndex={isWedding ? 0 : -1}
                  >
                    {isWedding && (
                      <>
                        <span className="mem-cal-ring mem-cal-ring--1" aria-hidden />
                        <span className="mem-cal-ring mem-cal-ring--2" aria-hidden />
                        <CalendarWeddingRing />
                      </>
                    )}
                    <span
                      className={`mem-cal-day relative z-20 inline-block ${isWedding ? "mem-cal-day--wedding" : ""}`}
                      style={{
                        fontFamily: "var(--font-display)",
                        fontWeight: isWedding ? 600 : 400,
                        fontSize: isWedding ? "clamp(1.1rem, 4.5vw, 1.25rem)" : "0.92rem",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {cell.day}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      </MemLiveLayer>
    </MemLiveSection>
  );
}
