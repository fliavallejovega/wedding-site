/**
 * Pure seat-block logic for seating canvas (one table_assignments row per guest;
 * seat_number = principal; guestSeats = block size with wrap on 1..maxSeats).
 */

export type GuestSeatInput = {
  id: string;
  invitation_status: string | null;
  max_attendees: number;
  number_of_attendees: number;
};

export type TableAssignmentInput = {
  guest_id: string;
  seat_number: number | null;
};

export function countGuestSeats(g: GuestSeatInput): number {
  const n =
    g.invitation_status === "confirmed"
      ? (g.number_of_attendees ?? 1)
      : (g.max_attendees ?? 1);
  return Math.max(1, Math.min(500, Math.floor(n)));
}

/** Physical seat indices occupied by one guest block (1-based, inclusive wrap). */
export function getReservedSeatsForGuest(
  seatNumber: number,
  seatCount: number,
  maxSeats: number
): number[] {
  if (maxSeats < 1 || seatCount < 1) return [];
  const principal = Math.floor(seatNumber);
  if (principal < 1 || principal > maxSeats) return [];
  const out: number[] = [];
  for (let i = 0; i < seatCount; i++) {
    const idx = ((principal - 1 + i) % maxSeats) + 1;
    out.push(idx);
  }
  return out;
}

function guestByIdMap(guests: GuestSeatInput[]): Map<string, GuestSeatInput> {
  const m = new Map<string, GuestSeatInput>();
  for (const g of guests) m.set(g.id, g);
  return m;
}

/** All seat indices 1..maxSeats currently taken by any guest's block on this table. */
export function getOccupiedSeatNumbers(
  assignments: TableAssignmentInput[],
  guests: GuestSeatInput[],
  maxSeats: number,
  excludeGuestId?: string
): Set<number> {
  const guestMap = guestByIdMap(guests);
  const taken = new Set<number>();
  for (const a of assignments) {
    if (excludeGuestId && a.guest_id === excludeGuestId) continue;
    if (a.seat_number == null) continue;
    const g = guestMap.get(a.guest_id);
    if (!g) continue;
    const block = getReservedSeatsForGuest(a.seat_number, countGuestSeats(g), maxSeats);
    for (const s of block) taken.add(s);
  }
  return taken;
}

export type CanPlaceResult =
  | { ok: true }
  | { ok: false; reason: "no_guest" | "invalid_seat" | "overlap" };

export function canPlaceGuestAtSeat(
  guestId: string,
  seatNumber: number,
  assignments: TableAssignmentInput[],
  guests: GuestSeatInput[],
  maxSeats: number
): CanPlaceResult {
  const guestMap = guestByIdMap(guests);
  const g = guestMap.get(guestId);
  if (!g) return { ok: false, reason: "no_guest" };
  const count = countGuestSeats(g);
  const block = getReservedSeatsForGuest(seatNumber, count, maxSeats);
  if (block.length !== count) return { ok: false, reason: "invalid_seat" };
  const occupied = getOccupiedSeatNumbers(assignments, guests, maxSeats, guestId);
  for (const s of block) {
    if (occupied.has(s)) return { ok: false, reason: "overlap" };
  }
  return { ok: true };
}

export function findFirstAvailableSeatBlock(
  guestId: string,
  assignments: TableAssignmentInput[],
  guests: GuestSeatInput[],
  maxSeats: number
): number | null {
  for (let s = 1; s <= maxSeats; s++) {
    if (canPlaceGuestAtSeat(guestId, s, assignments, guests, maxSeats).ok) return s;
  }
  return null;
}

export type MoveGuestSeatBlockResult =
  | { ok: true; principal: number; seats: number[] }
  | { ok: false; reason: string };

/** Preview move: validates placement; caller persists seat_number = principal. */
export function moveGuestSeatBlock(
  guestId: string,
  targetSeatNumber: number,
  assignments: TableAssignmentInput[],
  guests: GuestSeatInput[],
  maxSeats: number
): MoveGuestSeatBlockResult {
  const g = guestByIdMap(guests).get(guestId);
  if (!g) return { ok: false, reason: "Invitado no encontrado." };
  const count = countGuestSeats(g);
  const seats = getReservedSeatsForGuest(targetSeatNumber, count, maxSeats);
  if (seats.length !== count) return { ok: false, reason: "Asiento inválido para el tamaño del grupo." };
  const place = canPlaceGuestAtSeat(guestId, targetSeatNumber, assignments, guests, maxSeats);
  if (!place.ok) {
    if (place.reason === "overlap") return { ok: false, reason: "Esos asientos ya están ocupados." };
    return { ok: false, reason: "No se puede colocar el grupo aquí." };
  }
  return { ok: true, principal: targetSeatNumber, seats };
}

/** Sum of logical seats used on table (for capacity), excluding optional guest. */
export function sumGuestSeatsOnTable(
  assignments: TableAssignmentInput[],
  guests: GuestSeatInput[],
  excludeGuestId?: string
): number {
  const guestMap = guestByIdMap(guests);
  let sum = 0;
  for (const a of assignments) {
    if (excludeGuestId && a.guest_id === excludeGuestId) continue;
    const g = guestMap.get(a.guest_id);
    if (g) sum += countGuestSeats(g);
  }
  return sum;
}
