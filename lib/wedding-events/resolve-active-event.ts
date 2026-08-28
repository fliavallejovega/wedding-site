import type { InvitationContent } from "@/modules/invitation/queries";
import type { InvitationStatus } from "@/types/database";
import type { EventGuestRsvpState } from "./types";

const WEDDING_TZ = "America/Panama";

/** Fecha local YYYY-MM-DD en zona Panamá. */
export function weddingTodayDateString(nowMs = Date.now()): string {
  return new Date(nowMs).toLocaleDateString("en-CA", { timeZone: WEDDING_TZ });
}

function eventDateFromContent(
  eventId: string,
  eventContents: Record<string, InvitationContent>
): string | null {
  const raw = eventContents[eventId]?.wedding_date?.trim();
  return raw ? raw.slice(0, 10) : null;
}

/** Evento invitado cuya fecha coincide con hoy (Panamá), o null. */
export function resolveActiveEventForToday(
  eventRsvps: EventGuestRsvpState[],
  eventContents: Record<string, InvitationContent>,
  nowMs = Date.now()
): string | null {
  const invited = eventRsvps.filter((e) => e.invited);
  const today = weddingTodayDateString(nowMs);

  for (const ev of invited) {
    const date = eventDateFromContent(ev.weddingEventId, eventContents);
    if (date && date === today) return ev.weddingEventId;
  }
  return null;
}

/** Próximo evento invitado por fecha (útil entre bodas). */
export function resolveUpcomingEventId(
  eventRsvps: EventGuestRsvpState[],
  eventContents: Record<string, InvitationContent>,
  nowMs = Date.now()
): string | null {
  const invited = eventRsvps.filter((e) => e.invited);
  const today = weddingTodayDateString(nowMs);

  const dated = invited
    .map((ev) => ({
      id: ev.weddingEventId,
      date: eventDateFromContent(ev.weddingEventId, eventContents),
    }))
    .filter((x): x is { id: string; date: string } => !!x.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const upcoming = dated.find((d) => d.date >= today);
  return upcoming?.id ?? dated[dated.length - 1]?.id ?? invited[0]?.weddingEventId ?? null;
}

/**
 * Tab por defecto: evento de hoy → primer pendiente → sort_order (primer invitado).
 */
export function resolveDefaultEventTabId(
  eventRsvps: EventGuestRsvpState[],
  eventContents: Record<string, InvitationContent>,
  nowMs = Date.now()
): string | null {
  const invited = eventRsvps.filter((e) => e.invited);
  if (invited.length === 0) return null;

  const activeToday = resolveActiveEventForToday(eventRsvps, eventContents, nowMs);
  if (activeToday) return activeToday;

  const pending = invited.find((e) => e.rsvpStatus === "pending");
  if (pending) return pending.weddingEventId;

  return invited[0]?.weddingEventId ?? null;
}

const RSVP_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmó",
  declined: "No asiste",
};

export type DualEventRsvpBadge = {
  weddingEventId: string;
  eventName: string;
  status: InvitationStatus;
  label: string;
};

export function getDualEventRsvpSummary(
  eventRsvps: EventGuestRsvpState[]
): DualEventRsvpBadge[] {
  return eventRsvps
    .filter((e) => e.invited)
    .map((e) => ({
      weddingEventId: e.weddingEventId,
      eventName: e.eventName,
      status: e.rsvpStatus,
      label: RSVP_LABELS[e.rsvpStatus] ?? e.rsvpStatus,
    }));
}

/** Hub desbloqueado si confirmó al menos un evento al que está invitado. */
export function hasConfirmedAnyInvitedEvent(eventRsvps: EventGuestRsvpState[]): boolean {
  return eventRsvps.some((e) => e.invited && e.rsvpStatus === "confirmed");
}
