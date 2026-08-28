"use client";

import type { AnalyticsKind } from "@/lib/wedding-events/analytics";

/**
 * Fire-and-forget per-event tracking from the public invitation. Best-effort:
 * never throws, never blocks the UI. No-ops on the server.
 */
export function track(
  kind: AnalyticsKind,
  weddingEventId: string,
  guestId?: string | null,
  metadata?: Record<string, unknown>
): void {
  if (typeof window === "undefined" || !weddingEventId) return;
  try {
    const payload = JSON.stringify({ kind, weddingEventId, guestId: guestId ?? null, metadata });
    // sendBeacon survives page navigation (good for "share"/link clicks).
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      return;
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {
    // ignore — tracking must never break the invitation
  }
}
