"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/invitation/track-client";

/**
 * Records a single `visit` for an event when it first becomes visible. Used for
 * the single-event invitation path; the tabbed path tracks via MultiEventTabs.
 */
export function EventViewTracker({
  weddingEventId,
  guestId,
}: {
  weddingEventId: string;
  guestId: string;
}) {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    track("visit", weddingEventId, guestId);
  }, [weddingEventId, guestId]);
  return null;
}
