"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MapLinks } from "@/components/invitations/map-links";
import { submitReceptionRsvpAction } from "@/modules/guest/actions/rsvp";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  guestRsvp?: GuestRsvpState | null;
}

// ── Party palette ─────────────────────────────────────────────────────────────
const P = {
  base:      "#0D0204",
  baseLight: "#1A0510",
  magenta:   "#D4306B",
  coral:     "#E8652A",
  amber:     "#F0A844",
  dimText:   "rgba(255,255,255,0.45)",
  midText:   "rgba(255,255,255,0.70)",
  brightText:"rgba(255,255,255,0.92)",
} as const;

// ── Inline keyframes injected once ───────────────────────────────────────────
const KEYFRAMES = `
@keyframes partyFloat {
  0%,100% { transform: translateY(0px) rotate(0deg); opacity: 0.18; }
  50%      { transform: translateY(-18px) rotate(12deg); opacity: 0.35; }
}
@keyframes scrollPulse {
  0%,100% { transform: scaleY(1); opacity: 0.30; }
  50%     { transform: scaleY(1.6); opacity: 0.70; }
}
@keyframes revealSlide {
  from { opacity: 0; transform: translateY(22px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes stripePulse {
  0%,100% { opacity: 0.18; }
  50%     { opacity: 0.30; }
}
`;

function InjectKeyframes() {
  const injected = useRef(false);
  useEffect(() => {
    if (injected.current) return;
    const style = document.createElement("style");
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
    injected.current = true;
  }, []);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────

export function ReceptionExclusiveSection({ content, theme, guestRsvp }: Props) {
  const hasReception =
    content.reception_venue || content.reception_address || content.reception_time;

  return (
    <section data-audio-zone="party" className="relative w-full">
      <InjectKeyframes />

      {/* Cinematic bg veil — fades in as the party section scrolls into view */}
      <div
        className="party-bg-fade pointer-events-none absolute inset-x-0 top-0 h-[50vh] z-0"
        style={{ background: `linear-gradient(180deg, transparent 0%, ${P.base} 100%)` }}
        aria-hidden
      />

      {/* ── 1. Transition wall ──────────────────────────────────────────── */}
      <TransitionWall theme={theme} content={content} />

      {/* ── 2. Party hero ───────────────────────────────────────────────── */}
      <PartyHero content={content} />

      {/* ── 3. Reception details ────────────────────────────────────────── */}
      {hasReception && <ReceptionCard content={content} />}

      {/* ── 4. Party RSVP ───────────────────────────────────────────────── */}
      {guestRsvp && <PartyRsvpBlock guestRsvp={guestRsvp} content={content} />}

      {/* ── 5. Festive close ────────────────────────────────────────────── */}
      <PartyClose content={content} />
    </section>
  );
}

// ── 1 ∙ Transition wall ───────────────────────────────────────────────────────

function TransitionWall({
  theme,
  content,
}: {
  theme: ResolvedTheme;
  content: InvitationContent;
}) {
  return (
    <div
      className="relative w-full overflow-hidden flex flex-col items-center justify-center py-24 px-8"
      style={{
        background: `linear-gradient(160deg, ${theme.heading_color} 0%, ${P.base} 55%)`,
      }}
    >
      {/* diagonal stripe accent */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `repeating-linear-gradient(
            -52deg,
            ${P.magenta}00 0px,
            ${P.magenta}00 38px,
            ${P.magenta}18 39px,
            ${P.magenta}18 40px
          )`,
          animation: "stripePulse 3s ease-in-out infinite",
        }}
        aria-hidden
      />

      <div
        className="relative z-10 flex flex-col items-center gap-5 text-center"
        style={{ animation: "revealSlide 0.8s ease both" }}
      >
        <div className="flex items-center gap-4">
          <span className="text-lg" style={{ color: P.magenta }}>♪</span>
          <span
            className="text-[10px] tracking-[0.55em] uppercase font-semibold"
            style={{ color: "rgba(255,255,255,0.50)" }}
          >
            {content.party_wall_exclusive_label}
          </span>
          <span className="text-lg" style={{ color: P.coral }}>♫</span>
        </div>

        <p
          className="text-[clamp(2.5rem,14vw,5.5rem)] font-black uppercase leading-none tracking-tight"
          style={{
            background: `linear-gradient(135deg, #fff 20%, ${P.magenta} 55%, ${P.coral} 100%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            fontFamily: "var(--font-sans)",
          }}
        >
          <RevealLetters text={content.party_wall_title_line1} />
          <br />
          <RevealLetters text={content.party_wall_title_line2} startDelay={(content.party_wall_title_line1?.length ?? 0) * 50} />
        </p>

        <div
          className="h-0.5 w-20 rounded-full mt-2"
          style={{ background: `linear-gradient(90deg, ${P.magenta}, ${P.coral})` }}
        />
      </div>
    </div>
  );
}

/**
 * Splits text into per-letter spans that reveal bottom→up (clip-path) with a
 * stagger. The colour gradient stays on the parent <p> so it spans all letters.
 * Neutralised under prefers-reduced-motion (letterReveal disabled globally).
 */
function RevealLetters({ text, startDelay = 0 }: { text: string; startDelay?: number }) {
  const chars = (text ?? "").split("");
  return (
    <>
      {chars.map((ch, i) => (
        <span
          key={i}
          aria-hidden
          style={{
            display: "inline-block",
            whiteSpace: "pre",
            animation: `letterReveal 0.5s cubic-bezier(0.16,1,0.3,1) ${startDelay + i * 50}ms both`,
          }}
        >
          {ch}
        </span>
      ))}
    </>
  );
}

// ── 2 ∙ Party hero ────────────────────────────────────────────────────────────

const CONFETTI = ["♪", "♫", "★", "✦", "●", "◆"];

function PartyHero({ content }: { content: InvitationContent }) {
  return (
    <div
      className="relative w-full min-h-[100svh] flex flex-col items-center justify-center overflow-hidden px-8 py-24"
      style={{
        background: `radial-gradient(ellipse at 30% 40%, ${P.baseLight} 0%, ${P.base} 65%)`,
      }}
    >
      {/* Floating confetti */}
      <FloatingConfetti />

      <div
        className="relative z-10 flex flex-col items-center gap-8 text-center max-w-xs"
        style={{ animation: "revealSlide 0.9s 0.15s ease both" }}
      >
        {/* Pill tag */}
        <span
          className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full text-[10px] font-bold tracking-[0.45em] uppercase"
          style={{
            background: `linear-gradient(135deg, ${P.magenta}22, ${P.coral}22)`,
            border: `1px solid ${P.magenta}55`,
            color: P.magenta,
          }}
        >
          <span>♪</span>
          {content.party_hero_pill}
          <span>♪</span>
        </span>

        {/* Main heading */}
        <p
          className="text-[clamp(2.2rem,12vw,4.5rem)] font-black italic uppercase leading-[0.9] tracking-tight"
          style={{
            background: `linear-gradient(135deg, ${P.brightText} 0%, ${P.amber} 60%, ${P.coral} 100%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            fontFamily: "var(--font-display)",
          }}
        >
          {content.party_hero_title_line1}
          <br />
          {content.party_hero_title_line2}
        </p>

        {/* Secret message */}
        {content.secret_message && (
          <p
            className="text-base italic leading-relaxed"
            style={{ color: P.midText, fontFamily: "var(--font-display)" }}
          >
            &ldquo;{content.secret_message}&rdquo;
          </p>
        )}

        {/* Subtext */}
        <p
          className="text-xs leading-relaxed tracking-wide whitespace-pre-line"
          style={{ color: P.dimText, fontFamily: "var(--font-sans)" }}
        >
          {content.party_hero_subtext}
        </p>

        {/* Scroll indicator */}
        <div className="flex flex-col items-center gap-2 mt-2">
          <span
            className="text-[9px] tracking-[0.4em] uppercase"
            style={{ color: "rgba(255,255,255,0.25)" }}
          >
            {content.party_scroll_hint}
          </span>
          <div
            className="w-px h-8 rounded-full"
            style={{
              background: `linear-gradient(to bottom, ${P.magenta}, ${P.coral})`,
              animation: "scrollPulse 2.2s ease-in-out infinite",
            }}
          />
        </div>
      </div>
    </div>
  );
}

function FloatingConfetti() {
  const items = [
    { ch: CONFETTI[0], top: "8%",  left: "10%", delay: "0s",    size: "1.2rem", color: P.magenta },
    { ch: CONFETTI[1], top: "15%", left: "82%", delay: "0.7s",  size: "1rem",   color: P.coral   },
    { ch: CONFETTI[2], top: "25%", left: "5%",  delay: "1.4s",  size: "0.8rem", color: P.amber   },
    { ch: CONFETTI[3], top: "70%", left: "88%", delay: "0.3s",  size: "1rem",   color: P.magenta },
    { ch: CONFETTI[4], top: "80%", left: "12%", delay: "1.1s",  size: "0.7rem", color: P.coral   },
    { ch: CONFETTI[5], top: "55%", left: "90%", delay: "0.5s",  size: "0.8rem", color: P.amber   },
    { ch: CONFETTI[0], top: "40%", left: "4%",  delay: "1.8s",  size: "0.9rem", color: P.coral   },
    { ch: CONFETTI[1], top: "90%", left: "75%", delay: "2.1s",  size: "1.1rem", color: P.magenta },
  ];

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {items.map((item, i) => (
        <span
          key={i}
          className="absolute select-none"
          style={{
            top: item.top,
            left: item.left,
            fontSize: item.size,
            color: item.color,
            willChange: "transform",
            animation: `partyFloat ${3.5 + i * 0.3}s ${item.delay} ease-in-out infinite`,
          }}
        >
          {item.ch}
        </span>
      ))}
    </div>
  );
}

// ── 3 ∙ Reception card ────────────────────────────────────────────────────────

function ReceptionCard({ content }: { content: InvitationContent }) {
  return (
    <div
      className="w-full px-6 py-16 flex justify-center"
      style={{ background: `linear-gradient(180deg, ${P.base} 0%, ${P.baseLight} 100%)` }}
    >
      {/* gradient-border trick: outer div = gradient bg, inner = solid bg */}
      <div
        className="party-glow w-full max-w-sm rounded-2xl p-px"
        style={{
          background: `linear-gradient(135deg, ${P.magenta}, ${P.coral} 60%, ${P.amber})`,
        }}
      >
        <div
          className="w-full rounded-2xl px-8 py-10 flex flex-col items-center text-center gap-4"
          style={{ backgroundColor: "#160208" }}
        >
          <p
            className="text-[9px] font-bold tracking-[0.6em] uppercase"
            style={{ color: P.magenta, fontFamily: "var(--font-sans)" }}
          >
            {content.party_location_kicker}
          </p>

          {content.reception_time && (
            <p
              className="text-[clamp(1.5rem,7vw,2.2rem)] italic leading-tight"
              style={{
                color: P.amber,
                fontFamily: "var(--font-display)",
                fontWeight: 700,
              }}
            >
              {content.reception_time}
            </p>
          )}

          {content.reception_venue && (
            <p
              className="whitespace-pre-line text-lg font-semibold leading-snug"
              style={{ color: P.brightText, fontFamily: "var(--font-display)" }}
            >
              {content.reception_venue}
            </p>
          )}

          {content.reception_address && (
            <p
              className="text-sm leading-relaxed"
              style={{ color: P.midText, fontFamily: "var(--font-sans)" }}
            >
              {content.reception_address}
            </p>
          )}

          {content.reception_address && (
            <div className="pt-2">
              <MapLinks
                address={content.reception_address}
                lat={content.reception_lat}
                lng={content.reception_lng}
                accentColor={P.magenta}
                textColor={P.midText}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 4 ∙ Party RSVP ────────────────────────────────────────────────────────────

function PartyRsvpBlock({
  guestRsvp,
  content,
}: {
  guestRsvp: GuestRsvpState;
  content: InvitationContent;
}) {
  return (
    <div
      className="w-full px-6 py-16 flex justify-center"
      style={{ backgroundColor: P.base }}
    >
      <div className="w-full max-w-sm">
        <PartyRsvpForm guestRsvp={guestRsvp} content={content} />
      </div>
    </div>
  );
}

function PartyRsvpForm({
  guestRsvp,
  content,
}: {
  guestRsvp: GuestRsvpState;
  content: InvitationContent;
}) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError]   = useState<string | null>(null);
  const [submitDone, setSubmitDone]     = useState(false);

  const initialStatus =
    guestRsvp.reception_rsvp_status === "confirmed" ||
    guestRsvp.reception_rsvp_status === "declined"
      ? guestRsvp.reception_rsvp_status
      : null;

  const [selected, setSelected]   = useState<"confirmed" | "declined" | null>(initialStatus);
  const [attendees, setAttendees] = useState(
    guestRsvp.reception_attendees > 0 ? guestRsvp.reception_attendees : guestRsvp.max_attendees
  );

  const hasResponded = initialStatus !== null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    setServerError(null);
    setSubmitDone(false);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await submitReceptionRsvpAction(fd);
      if ("error" in result) setServerError(result.error);
      else setSubmitDone(true);
    });
  }

  if (submitDone && !serverError) {
    return (
      <div className="text-center space-y-4 py-6">
        <p
          className="text-[clamp(1.4rem,6vw,2rem)] italic"
          style={{ color: P.brightText, fontFamily: "var(--font-display)" }}
        >
          {selected === "confirmed"
            ? content.party_rsvp_success_confirmed
            : content.party_rsvp_success_declined}
        </p>
        {selected === "confirmed" && attendees > 0 && (
          <p className="text-sm" style={{ color: P.dimText }}>
            {attendees === 1 ? "1 persona confirmada." : `${attendees} personas confirmadas.`}
          </p>
        )}
        <button
          type="button"
          onClick={() => setSubmitDone(false)}
          className="text-xs tracking-widest uppercase mt-4 transition-opacity hover:opacity-70"
          style={{ color: P.magenta }}
        >
          {content.party_rsvp_change_response}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="text-center space-y-3">
        <span
          className="inline-flex items-center gap-2 px-4 py-1 rounded-full text-[10px] font-bold tracking-[0.4em] uppercase"
          style={{
            background: `${P.magenta}22`,
            border: `1px solid ${P.magenta}44`,
            color: P.magenta,
          }}
        >
          {content.party_rsvp_section_label}
        </span>
        <p
          className="text-[clamp(1.5rem,7vw,2rem)] italic font-bold leading-tight"
          style={{ color: P.brightText, fontFamily: "var(--font-display)" }}
        >
          {content.party_rsvp_title}
        </p>
        <p
          className="text-xs leading-relaxed whitespace-pre-line"
          style={{ color: P.dimText, fontFamily: "var(--font-sans)" }}
        >
          {content.party_rsvp_subtitle}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <input type="hidden" name="reception_rsvp_status" value={selected ?? ""} />
        <input type="hidden" name="reception_attendees"   value={attendees} />

        {/* Status buttons */}
        <div className="flex flex-col gap-3">
          {(["confirmed", "declined"] as const).map((status) => {
            const isSelected = selected === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setSelected(status);
                  if (status === "declined") setAttendees(0);
                  else if (attendees === 0) setAttendees(guestRsvp.max_attendees);
                }}
                className="w-full px-5 py-3.5 text-sm text-left transition-all duration-150"
                style={{
                  border: `1px solid ${isSelected ? P.magenta : "rgba(255,255,255,0.12)"}`,
                  color:  isSelected ? P.magenta : P.dimText,
                  background: isSelected
                    ? `linear-gradient(135deg, ${P.magenta}18, ${P.coral}10)`
                    : "transparent",
                  fontFamily: "var(--font-sans)",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {status === "confirmed"
                  ? content.party_rsvp_confirm_button
                  : content.party_rsvp_decline_button}
              </button>
            );
          })}
        </div>

        {/* Attendees stepper */}
        {selected === "confirmed" && guestRsvp.max_attendees > 1 && (
          <div className="flex items-center justify-between px-1 pt-1">
            <span
              className="text-sm"
              style={{ color: P.midText, fontFamily: "var(--font-sans)" }}
            >
              {content.party_rsvp_personas_label}
            </span>
            <div className="flex items-center gap-4">
              {[
                { op: "−", fn: () => setAttendees(Math.max(1, attendees - 1)), disabled: attendees <= 1 },
                { op: "+", fn: () => setAttendees(Math.min(guestRsvp.max_attendees, attendees + 1)), disabled: attendees >= guestRsvp.max_attendees },
              ].map(({ op, fn, disabled }) => (
                <button
                  key={op}
                  type="button"
                  onClick={fn}
                  disabled={disabled || isPending}
                  className="w-9 h-9 flex items-center justify-center text-sm transition-opacity disabled:opacity-30"
                  style={{ border: `1px solid ${P.magenta}55`, color: P.magenta }}
                >
                  {op}
                </button>
              ))}
              {/* count shown between */}
            </div>
          </div>
        )}
        {selected === "confirmed" && guestRsvp.max_attendees > 1 && (
          <div className="flex justify-center">
            <span
              className="text-2xl font-bold tabular-nums"
              style={{ color: P.amber }}
            >
              {attendees}
            </span>
          </div>
        )}

        {serverError && (
          <p className="text-xs" style={{ color: P.coral }}>{serverError}</p>
        )}

        {selected && (
          <button
            type="submit"
            disabled={isPending}
            className="w-full px-6 py-4 text-xs font-bold tracking-[0.25em] uppercase transition-all duration-200 disabled:opacity-50 rounded-sm"
            style={{
              background: `linear-gradient(135deg, ${P.magenta}, ${P.coral})`,
              color: "#fff",
              WebkitTapHighlightColor: "transparent",
              minHeight: 52,
            }}
          >
            {isPending
              ? content.party_rsvp_sending
              : hasResponded
                ? content.party_rsvp_submit_updating
                : content.party_rsvp_submit}
          </button>
        )}
      </form>
    </div>
  );
}

// ── 5 ∙ Festive close ─────────────────────────────────────────────────────────

function PartyClose({ content }: { content: InvitationContent }) {
  const dots = [P.magenta, P.coral, P.amber, P.coral, P.magenta];
  const coupleNames = content.couple_names;

  return (
    <div
      className="w-full px-8 py-20 flex flex-col items-center gap-7 text-center"
      style={{ background: `linear-gradient(180deg, ${P.base} 0%, ${P.baseLight} 100%)` }}
    >
      <p
        className="text-sm leading-relaxed max-w-xs whitespace-pre-line"
        style={{ color: P.dimText, fontFamily: "var(--font-sans)" }}
      >
        {content.party_close_body}
      </p>

      {coupleNames && (
        <p
          className="text-[clamp(2rem,10vw,3.5rem)] italic font-bold leading-none"
          style={{
            background: `linear-gradient(135deg, ${P.brightText} 0%, ${P.magenta} 60%, ${P.coral} 100%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            fontFamily: "var(--font-display)",
          }}
        >
          {coupleNames}
        </p>
      )}

      <p
        className="text-sm font-bold tracking-[0.3em] uppercase"
        style={{ color: P.magenta }}
      >
        {content.party_close_footer}
      </p>

      {/* Confetti dot row */}
      <div className="flex items-center gap-3 mt-1">
        {dots.map((color, i) => (
          <span
            key={i}
            className="text-base select-none"
            style={{
              color,
              willChange: "transform",
              animation: `partyFloat ${2.5 + i * 0.4}s ${i * 0.3}s ease-in-out infinite`,
              display: "inline-block",
            }}
          >
            {i % 2 === 0 ? "♪" : "✦"}
          </span>
        ))}
      </div>
    </div>
  );
}
