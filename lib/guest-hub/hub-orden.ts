import { parseWeddingDate } from "@/lib/invitation/parse-wedding-date";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";

export const HUB_ORDEN_FORCE_LIVE_KEY = "hub_orden_force_live";

const WEDDING_TZ = "America/Panama";

/** Fecha local de la boda (YYYY-MM-DD) en zona Panamá. */
export function weddingDayToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: WEDDING_TZ });
}

export function isWeddingDay(weddingDate: string | undefined, nowMs = Date.now()): boolean {
  if (!weddingDate?.trim()) return false;
  const day = weddingDate.slice(0, 10);
  const today = new Date(nowMs).toLocaleDateString("en-CA", { timeZone: WEDDING_TZ });
  return today === day;
}

export function isHubOrdenLive(
  weddingDate: string | undefined,
  ceremonyTime: string | undefined,
  forceLive: boolean,
  nowMs = Date.now()
): boolean {
  return resolveHubOrdenPanelLive(weddingDate, ceremonyTime, forceLive, null, nowMs).live;
}

export function resolveHubOrdenPanelLive(
  weddingDate: string | undefined,
  ceremonyTime: string | undefined,
  forceLive: boolean,
  scheduledTest: HubOrdenScheduledTestState | null | undefined,
  nowMs = Date.now()
): { live: boolean; countdownTargetMs: number | null } {
  if (forceLive) return { live: true, countdownTargetMs: null };

  if (scheduledTest?.active && scheduledTest.scheduledAt) {
    const targetMs = Date.parse(scheduledTest.scheduledAt);
    if (Number.isFinite(targetMs)) {
      return {
        live: nowMs >= targetMs,
        countdownTargetMs: targetMs,
      };
    }
  }

  const target = parseWeddingDate(weddingDate ?? "", ceremonyTime);
  if (!target) return { live: false, countdownTargetMs: null };

  const targetMs = target.getTime();
  return {
    live: nowMs >= targetMs,
    countdownTargetMs: targetMs,
  };
}

/** Hora legible para invitados (es-PA, 12 h). Acepta HH:MM (24 h) o texto ya con a.m./p.m. */
export function formatHubTimelineTime(startTime: string | null | undefined): string {
  if (!startTime?.trim()) return "";
  const raw = startTime.trim();

  // Igual que en la invitación: no reinterpretar si ya trae meridiano.
  if (/(a\.?\s*m\.?|p\.?\s*m\.?|\bam\b|\bpm\b)/i.test(raw)) {
    return raw;
  }

  const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return raw;

  const hour24 = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  if (hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) return raw;

  const d = new Date(Date.UTC(2000, 0, 1, hour24, minute));
  return d.toLocaleTimeString("es-PA", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
}
