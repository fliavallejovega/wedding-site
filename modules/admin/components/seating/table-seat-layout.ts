import type { TableShape } from "@/types/database";

/** Center of seat marker in table-local pixel coords (origin top-left of table box). */
export type SeatSlotPixel = {
  seatIndex: number;
  cx: number;
  cy: number;
  /** radians; used for optional label orientation */
  angle: number;
};

export type SeatSlotPosition = {
  seatIndex: number;
  /** 0..1 from left, 0..1 from top — parent is table box */
  x: number;
  y: number;
  /** radians, 0 = up */
  angle: number;
};

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

/** Round table: seat 1 at top (-90° in standard math = up), clockwise. */
export function layoutRoundSeats(maxSeats: number): SeatSlotPosition[] {
  if (maxSeats < 1) return [];
  const step = (2 * Math.PI) / maxSeats;
  const out: SeatSlotPosition[] = [];
  for (let i = 1; i <= maxSeats; i++) {
    const k = i - 1;
    const angle = -Math.PI / 2 + k * step;
    const x = 0.5 + 0.46 * Math.cos(angle);
    const y = 0.5 + 0.46 * Math.sin(angle);
    out.push({ seatIndex: i, x, y, angle });
  }
  return out;
}

/**
 * Rectangle: distribute along perimeter clockwise starting top edge from left.
 * Order: top (left→right), right (top→bottom), bottom (right→left), left (bottom→top).
 */
export function layoutRectSeats(maxSeats: number, aspectW: number, aspectH: number): SeatSlotPosition[] {
  if (maxSeats < 1) return [];
  const w = Math.max(1, aspectW);
  const h = Math.max(1, aspectH);
  const perim = 2 * (w + h);
  const out: SeatSlotPosition[] = [];

  function pointAlongPerimeter(t: number): { x: number; y: number; angle: number } {
    let u = (t % 1 + 1) % 1;
    const lenTop = w / perim;
    const lenRight = h / perim;
    const lenBottom = w / perim;
    if (u < lenTop) {
      const p = u / lenTop;
      return { x: p, y: 0, angle: 0 };
    }
    u -= lenTop;
    if (u < lenRight) {
      const p = u / lenRight;
      return { x: 1, y: p, angle: Math.PI / 2 };
    }
    u -= lenRight;
    if (u < lenBottom) {
      const p = u / lenBottom;
      return { x: 1 - p, y: 1, angle: Math.PI };
    }
    u -= lenBottom;
    const p = u / (1 - lenTop - lenRight - lenBottom);
    return { x: 0, y: 1 - p, angle: -Math.PI / 2 };
  }

  for (let i = 1; i <= maxSeats; i++) {
    const t = (i - 0.5) / maxSeats;
    const { x, y, angle } = pointAlongPerimeter(t);
    const margin = 0.06;
    const xn = margin + (1 - 2 * margin) * x;
    const yn = margin + (1 - 2 * margin) * y;
    out.push({ seatIndex: i, x: xn, y: yn, angle });
  }
  return out;
}

export function layoutSeatsForTable(
  shape: TableShape,
  maxSeats: number,
  width: number,
  height: number
): SeatSlotPosition[] {
  if (shape === "round") return layoutRoundSeats(maxSeats);
  return layoutRectSeats(maxSeats, width, height);
}

const DEFAULT_SEAT_OUTSET = 48;

/** Seats outside the table perimeter (round: outside inscribed circle; rect: outside rectangle edges). */
export function layoutRoundSeatsOutsidePixels(
  maxSeats: number,
  width: number,
  height: number,
  outset: number = DEFAULT_SEAT_OUTSET
): SeatSlotPixel[] {
  if (maxSeats < 1) return [];
  const cx0 = width / 2;
  const cy0 = height / 2;
  const tableR = Math.min(width, height) / 2;
  const avatarR = tableR + outset;
  const step = (2 * Math.PI) / maxSeats;
  const out: SeatSlotPixel[] = [];
  for (let i = 1; i <= maxSeats; i++) {
    const k = i - 1;
    const angle = -Math.PI / 2 + k * step;
    out.push({
      seatIndex: i,
      cx: cx0 + Math.cos(angle) * avatarR,
      cy: cy0 + Math.sin(angle) * avatarR,
      angle,
    });
  }
  return out;
}

/**
 * Rectangle: seat centers on a loop outside the table rect, clockwise from top edge (left → right).
 */
export function layoutRectSeatsOutsidePixels(
  maxSeats: number,
  width: number,
  height: number,
  outset: number = DEFAULT_SEAT_OUTSET
): SeatSlotPixel[] {
  if (maxSeats < 1) return [];
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const OUT = outset;
  const perim = 2 * w + 2 * h;
  const out: SeatSlotPixel[] = [];

  for (let i = 1; i <= maxSeats; i++) {
    const d = ((i - 0.5) / maxSeats) * perim;
    let cx: number;
    let cy: number;
    let angle: number;

    if (d < w) {
      cx = d;
      cy = -OUT;
      angle = 0;
    } else if (d < w + h) {
      cx = w + OUT;
      cy = d - w;
      angle = Math.PI / 2;
    } else if (d < 2 * w + h) {
      cx = w - (d - w - h);
      cy = h + OUT;
      angle = Math.PI;
    } else {
      cx = -OUT;
      cy = h - (d - 2 * w - h);
      angle = -Math.PI / 2;
    }
    out.push({ seatIndex: i, cx, cy, angle });
  }
  return out;
}

export function layoutSeatsOutsidePixels(
  shape: TableShape,
  maxSeats: number,
  width: number,
  height: number,
  outset: number = DEFAULT_SEAT_OUTSET
): SeatSlotPixel[] {
  if (shape === "round") return layoutRoundSeatsOutsidePixels(maxSeats, width, height, outset);
  return layoutRectSeatsOutsidePixels(maxSeats, width, height, outset);
}

/** Offset from table edge (px) for seat marker by occupancy tier — aligns with reference (numbers tight, avatars further out). */
export type SeatLayoutTier = "empty" | "reserved" | "primary";

const ROUND_EDGE_EMPTY = 11;
const ROUND_EDGE_RESERVED = 22;
const ROUND_EDGE_PRIMARY = 38;

const RECT_EDGE_EMPTY = 10;
const RECT_EDGE_RESERVED = 22;
const RECT_EDGE_PRIMARY = 40;

function roundSeatAtEdgeOffset(
  maxSeats: number,
  width: number,
  height: number,
  seatIndex: number,
  edgeOffset: number
): Pick<SeatSlotPixel, "cx" | "cy" | "angle"> {
  if (maxSeats < 1 || seatIndex < 1) return { cx: 0, cy: 0, angle: 0 };
  const cx0 = width / 2;
  const cy0 = height / 2;
  const tableR = Math.min(width, height) / 2;
  const R = tableR + edgeOffset;
  const step = (2 * Math.PI) / maxSeats;
  const k = seatIndex - 1;
  const angle = -Math.PI / 2 + k * step;
  return {
    cx: cx0 + Math.cos(angle) * R,
    cy: cy0 + Math.sin(angle) * R,
    angle,
  };
}

function rectSeatAtEdgeOffset(
  maxSeats: number,
  width: number,
  height: number,
  seatIndex: number,
  OUT: number
): Pick<SeatSlotPixel, "cx" | "cy" | "angle"> {
  if (maxSeats < 1 || seatIndex < 1) return { cx: 0, cy: 0, angle: 0 };
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const perim = 2 * w + 2 * h;
  const d = ((seatIndex - 0.5) / maxSeats) * perim;
  let cx: number;
  let cy: number;
  let angle: number;

  if (d < w) {
    cx = d;
    cy = -OUT;
    angle = 0;
  } else if (d < w + h) {
    cx = w + OUT;
    cy = d - w;
    angle = Math.PI / 2;
  } else if (d < 2 * w + h) {
    cx = w - (d - w - h);
    cy = h + OUT;
    angle = Math.PI;
  } else {
    cx = -OUT;
    cy = h - (d - 2 * w - h);
    angle = -Math.PI / 2;
  }
  return { cx, cy, angle };
}

export function edgeOffsetForTier(shape: TableShape, tier: SeatLayoutTier): number {
  if (shape === "round") {
    if (tier === "empty") return ROUND_EDGE_EMPTY;
    if (tier === "reserved") return ROUND_EDGE_RESERVED;
    return ROUND_EDGE_PRIMARY;
  }
  if (tier === "empty") return RECT_EDGE_EMPTY;
  if (tier === "reserved") return RECT_EDGE_RESERVED;
  return RECT_EDGE_PRIMARY;
}

/** One seat position for the given tier (empty = tight ring of numbers, primary = avatar ring). */
export function seatSlotPixelForTier(
  shape: TableShape,
  maxSeats: number,
  width: number,
  height: number,
  seatIndex: number,
  tier: SeatLayoutTier
): SeatSlotPixel {
  const off = edgeOffsetForTier(shape, tier);
  const { cx, cy, angle } =
    shape === "round"
      ? roundSeatAtEdgeOffset(maxSeats, width, height, seatIndex, off)
      : rectSeatAtEdgeOffset(maxSeats, width, height, seatIndex, off);
  return { seatIndex, cx, cy, angle };
}

/** @deprecated Prefer `layoutSeatsOutsidePixels` + `SeatSlotPixel`; kept for legacy callers. */
export function seatPixelPosition(
  slot: SeatSlotPosition,
  tableWidth: number,
  tableHeight: number,
  avatarPx: number
): { left: number; top: number } {
  const cx = slot.x * tableWidth - avatarPx / 2;
  const cy = slot.y * tableHeight - avatarPx / 2;
  return { left: clamp(cx, -avatarPx * 0.25, tableWidth - avatarPx * 0.75), top: clamp(cy, -avatarPx * 0.25, tableHeight - avatarPx * 0.75) };
}
