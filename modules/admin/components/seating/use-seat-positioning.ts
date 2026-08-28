"use client";

import { useMemo } from "react";
import type { TableShape } from "@/types/database";

export type SeatingCanvasPrefs = {
  compact?: boolean;
  spacing?: number;
  /** Optional override (px) applied as delta to all tier radii — reserved for future UI. */
  seatOutset?: number;
};

const DEFAULT_AVATAR = 40;
const COMPACT_AVATAR = 34;

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

/** Avatar size + optional user “compact” only (no auto-hide names on ring). */
export function useSeatPositioning(opts: {
  shape: TableShape;
  maxSeats: number;
  width: number;
  height: number;
  zoom: number;
  prefs?: SeatingCanvasPrefs | null;
}) {
  const { zoom, prefs } = opts;
  const spacingScale = typeof prefs?.spacing === "number" ? clamp(prefs.spacing, 0.7, 1.3) : 1;
  const compact = !!prefs?.compact;

  const baseAvatar = compact ? COMPACT_AVATAR : DEFAULT_AVATAR;
  const avatarPx = Math.round((baseAvatar * spacingScale) / Math.sqrt(Math.max(1, zoom)));

  return {
    avatarPx,
    compact,
    spacingScale,
  };
}
