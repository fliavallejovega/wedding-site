"use client";

import { useTransition, useState } from "react";
import { useReveal } from "@/hooks/use-reveal";
import { WeddingButton } from "@/components/ui/wedding-button";
import { submitRsvpAction } from "@/modules/guest/actions/rsvp";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";

interface RsvpSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
  guestRsvp: GuestRsvpState | null;
  weddingEventId?: string;
  eventName?: string;
}

type SelectedStatus = "confirmed" | "declined";

export function RsvpSection({
  content: _content,
  theme,
  variant,
  guestRsvp,
  weddingEventId,
  eventName,
}: RsvpSectionProps) {
  const ref = useReveal();
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitDone, setSubmitDone] = useState(false);

  const initialStatus =
    guestRsvp?.invitation_status === "confirmed" ||
    guestRsvp?.invitation_status === "declined"
      ? (guestRsvp.invitation_status as SelectedStatus)
      : null;

  const [selectedStatus, setSelectedStatus] =
    useState<SelectedStatus | null>(initialStatus);
  const [attendees, setAttendees] = useState(
    guestRsvp?.number_of_attendees ?? 1
  );
  const [notes, setNotes] = useState(guestRsvp?.confirmation_notes ?? "");

  const maxAttendees = guestRsvp?.max_attendees ?? 1;
  const hasResponded =
    guestRsvp?.invitation_status === "confirmed" ||
    guestRsvp?.invitation_status === "declined";
  const showSuccess = submitDone && !serverError;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedStatus) return;
    setServerError(null);
    setSubmitDone(false);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await submitRsvpAction(formData);
      if ("error" in result) {
        setServerError(result.error);
      } else {
        setSubmitDone(true);
      }
    });
  }

  return (
    <section ref={ref} className="w-full px-6 py-28 sm:py-40">
      <div className="mx-auto w-full max-w-xl text-center">
        <p
          className="text-[11px] tracking-[0.5em] uppercase mb-7"
          style={{ color: "var(--accent)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          {eventName ? `RSVP · ${eventName}` : "Confirmación de asistencia"}
        </p>

        <p
          className="mb-16 fade-up-slow"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(2.2rem, 6vw, 3.6rem)",
            lineHeight: 1.05,
            color: "var(--heading)",
          }}
        >
          ¿Nos acompañarás en este día?
        </p>

        {showSuccess ? (
          <SuccessBanner status={selectedStatus!} attendees={attendees} />
        ) : (
          <RsvpForm
            theme={theme}
            selectedStatus={selectedStatus}
            setSelectedStatus={setSelectedStatus}
            attendees={attendees}
            setAttendees={setAttendees}
            maxAttendees={maxAttendees}
            notes={notes}
            setNotes={setNotes}
            hasResponded={hasResponded}
            isPending={isPending}
            serverError={serverError}
            onSubmit={handleSubmit}
            weddingEventId={weddingEventId}
          />
        )}
      </div>
    </section>
  );
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

interface RsvpFormProps {
  theme: ResolvedTheme;
  selectedStatus: SelectedStatus | null;
  setSelectedStatus: (s: SelectedStatus) => void;
  attendees: number;
  setAttendees: (n: number) => void;
  maxAttendees: number;
  notes: string;
  setNotes: (s: string) => void;
  hasResponded: boolean;
  isPending: boolean;
  serverError: string | null;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  weddingEventId?: string;
}

function RsvpForm({
  theme,
  selectedStatus,
  setSelectedStatus,
  attendees,
  setAttendees,
  maxAttendees,
  notes,
  setNotes,
  hasResponded,
  isPending,
  serverError,
  onSubmit,
  weddingEventId,
}: RsvpFormProps) {
  const isConfirming = selectedStatus === "confirmed";

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-8 w-full max-w-md mx-auto"
      data-reveal
      data-delay="100"
    >
      {/* Hidden fields */}
      <input type="hidden" name="invitation_status" value={selectedStatus ?? ""} />
      <input type="hidden" name="number_of_attendees" value={attendees} />
      {weddingEventId && (
        <input type="hidden" name="wedding_event_id" value={weddingEventId} />
      )}

      {/* Status selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <StatusButton
          label="Sí, asistiré"
          selected={selectedStatus === "confirmed"}
          onClick={() => {
            setSelectedStatus("confirmed");
            if (attendees < 1) setAttendees(1);
          }}
          theme={theme}
        />
        <StatusButton
          label="No podré asistir"
          selected={selectedStatus === "declined"}
          onClick={() => {
            setSelectedStatus("declined");
            setAttendees(0);
          }}
          theme={theme}
        />
      </div>

      {/* Attendees stepper — reveals (max-height) when confirming */}
      {maxAttendees > 1 && (
        <div
          className="overflow-hidden motion-safe:transition-all motion-safe:duration-500 motion-safe:ease-out"
          style={{
            maxHeight: isConfirming ? "200px" : "0px",
            opacity: isConfirming ? 1 : 0,
          }}
          aria-hidden={!isConfirming}
        >
          <div
            className="border px-5 py-4"
            style={{ borderColor: "var(--divider)" }}
          >
            <div className="flex items-center justify-between gap-4">
              <span
                className="text-sm"
                style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }}
              >
                Número de asistentes
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAttendees(Math.max(1, attendees - 1))}
                  disabled={attendees <= 1 || isPending}
                  className="flex h-10 w-10 items-center justify-center rounded-full border text-base font-light transition-opacity disabled:opacity-30 motion-safe:active:scale-95"
                  style={{ borderColor: "var(--divider)", color: "var(--heading)" }}
                  aria-label="Menos asistentes"
                >
                  −
                </button>
                <span
                  className="min-w-[2rem] text-center text-base tabular-nums"
                  style={{ color: "var(--heading)", fontFamily: "var(--font-sans)" }}
                >
                  {attendees}
                </span>
                <button
                  type="button"
                  onClick={() => setAttendees(Math.min(maxAttendees, attendees + 1))}
                  disabled={attendees >= maxAttendees || isPending}
                  className="flex h-10 w-10 items-center justify-center rounded-full border text-base font-light transition-opacity disabled:opacity-30 motion-safe:active:scale-95"
                  style={{ borderColor: "var(--divider)", color: "var(--heading)" }}
                  aria-label="Más asistentes"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notes */}
      {selectedStatus && (
        <textarea
          name="confirmation_notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Un mensaje para los novios (opcional)…"
          maxLength={500}
          rows={4}
          disabled={isPending}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = theme.accent_color;
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = "var(--divider)";
          }}
          className="w-full resize-none px-4 py-3.5 text-sm outline-none transition-[border-color] duration-300"
          style={{
            backgroundColor: "transparent",
            border: "1px solid var(--divider)",
            color: "var(--text)",
            fontFamily: "var(--font-sans)",
          }}
        />
      )}

      {/* Error */}
      {serverError && (
        <p className="text-xs" style={{ color: "var(--accent)" }}>
          {serverError}
        </p>
      )}

      {/* Submit */}
      {selectedStatus && (
        <WeddingButton
          type="submit"
          variant="filled"
          disabled={isPending}
          className="lux-underline"
          style={{ backgroundColor: "var(--accent)", color: "var(--bg)" }}
        >
          {isPending
            ? "Enviando…"
            : hasResponded
            ? "Actualizar respuesta"
            : "Confirmar asistencia"}
        </WeddingButton>
      )}
    </form>
  );
}

interface StatusButtonProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  theme: ResolvedTheme;
}

function StatusButton({ label, selected, onClick }: StatusButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full px-5 py-4 text-sm tracking-[0.12em] uppercase motion-safe:transition-all motion-safe:duration-500"
      style={{
        border: selected ? "1px solid var(--accent)" : "1px solid var(--divider)",
        color: selected ? "var(--heading)" : "var(--text)",
        fontFamily: "var(--font-sans)",
        backgroundColor: selected ? "var(--accent-soft)" : "transparent",
      }}
    >
      {label}
    </button>
  );
}

interface SuccessBannerProps {
  status: SelectedStatus;
  attendees: number;
}

function SuccessBanner({ status, attendees }: SuccessBannerProps) {
  return (
    <div className="text-center" data-reveal>
      {status === "confirmed" && (
        <svg className="mx-auto mb-6 h-12 w-12" viewBox="0 0 52 52" fill="none" aria-hidden>
          <circle cx="26" cy="26" r="24" stroke="var(--accent)" strokeWidth="1.5" opacity="0.3" />
          <path
            d="M16 27 L23 34 L37 19"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: 40,
              strokeDashoffset: 40,
              animation: "drawCheck 0.6s cubic-bezier(0.16,1,0.3,1) 0.15s forwards",
            }}
          />
        </svg>
      )}

      <p
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "clamp(2rem, 6vw, 3.2rem)",
          lineHeight: 1.05,
          color: "var(--heading)",
        }}
      >
        {status === "confirmed" ? "¡Nos vemos pronto!" : "Lo entendemos, gracias"}
      </p>

      {status === "confirmed" && attendees > 0 && (
        <p
          className="mt-4 text-sm"
          style={{ fontFamily: "var(--font-serif)", color: "var(--text)" }}
        >
          {attendees === 1
            ? "1 asistente confirmado."
            : `${attendees} asistentes confirmados.`}
        </p>
      )}

      <WeddingButton
        type="button"
        variant="ghost"
        size="sm"
        style={{ color: "var(--accent)", fontFamily: "var(--font-sans)" }}
        onClick={() => window.location.reload()}
        className="mt-8 lux-underline"
      >
        Cambiar respuesta
      </WeddingButton>
    </div>
  );
}
