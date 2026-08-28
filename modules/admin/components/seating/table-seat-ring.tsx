"use client";

/**
 * Renders seats 1..maxSeats always (empty / reserved / primary) with tier-based radii
 * (see `seatSlotPixelForTier` in table-seat-layout). Parent `CanvasItem` applies table rotation.
 * Per-seat droppables: enabled on empty and primary; disabled on reserved companion slots.
 */

import React, { useMemo } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { TableShape } from "@/types/database";
import {
  countGuestSeats,
  getReservedSeatsForGuest,
} from "@/modules/admin/components/seating/seat-assignment-engine";
import { seatSlotPixelForTier } from "@/modules/admin/components/seating/table-seat-layout";
import { useSeatPositioning, type SeatingCanvasPrefs } from "@/modules/admin/components/seating/use-seat-positioning";
import { SeatAvatar, type NameOutward, type SeatAvatarGuest } from "@/modules/admin/components/seating/seat-avatar";
import { SeatNumber } from "@/modules/admin/components/seating/seat-number";

export type TableSeatRingGuest = SeatAvatarGuest & {
  side: string | null;
  family_group: string | null;
  confirmation_notes: string | null;
  dietary_notes: string | null;
  max_attendees: number;
  number_of_attendees: number;
};

export type TableSeatRingAssignment = {
  guest_id: string;
  seat_number: number | null;
};

function guestSeatsLocal(g: Pick<TableSeatRingGuest, "invitation_status" | "max_attendees" | "number_of_attendees">) {
  return countGuestSeats({
    id: "",
    invitation_status: g.invitation_status,
    max_attendees: g.max_attendees,
    number_of_attendees: g.number_of_attendees,
  });
}

type SeatOwner =
  | { kind: "primary"; guest: TableSeatRingGuest; principalSeat: number }
  | { kind: "reserved"; guest: TableSeatRingGuest; principalSeat: number };

function buildSeatOwners(
  assignments: TableSeatRingAssignment[],
  guestById: Map<string, TableSeatRingGuest>,
  maxSeats: number
): Map<number, SeatOwner> {
  const map = new Map<number, SeatOwner>();
  for (const a of assignments) {
    const g = guestById.get(a.guest_id);
    if (!g || a.seat_number == null) continue;
    const n = guestSeatsLocal(g);
    const seats = getReservedSeatsForGuest(a.seat_number, n, maxSeats);
    for (const idx of seats) {
      if (!map.has(idx)) {
        map.set(idx, {
          kind: idx === a.seat_number ? "primary" : "reserved",
          guest: g,
          principalSeat: a.seat_number,
        });
      }
    }
  }
  return map;
}

/** Dirección hacia fuera de la mesa para colocar el nombre al costado (coords mesa, y abajo). */
function nameOutwardUnit(shape: TableShape, angleRad: number): NameOutward {
  if (shape === "round") {
    return { dx: Math.cos(angleRad), dy: Math.sin(angleRad) };
  }
  return { dx: Math.sin(angleRad), dy: -Math.cos(angleRad) };
}

function SeatDropTarget({
  tableId,
  seatIndex,
  disabled,
  cx,
  cy,
  hitSize,
  children,
}: {
  tableId: string;
  seatIndex: number;
  disabled: boolean;
  cx: number;
  cy: number;
  hitSize: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `seat-${tableId}-${seatIndex}`,
    disabled,
    data: { type: "seat", tableId, seatIndex },
  });
  return (
    <div
      ref={setNodeRef}
      className={`absolute flex items-center justify-center ${
        disabled ? "pointer-events-none" : "pointer-events-auto"
      } ${isOver && !disabled ? "rounded-full ring-2 ring-amber-400/80 ring-offset-1" : ""}`}
      style={{
        left: cx,
        top: cy,
        width: hitSize,
        height: hitSize,
        transform: "translate(-50%, -50%)",
      }}
    >
      {children}
    </div>
  );
}

function DraggablePrimaryAvatar({
  guest,
  tableId,
  principalSeat,
  sizePx,
  seatNumber,
  compact,
  selected,
  onSelectGuest,
  tableRotation,
  nameOutward,
}: {
  guest: TableSeatRingGuest;
  tableId: string;
  principalSeat: number;
  sizePx: number;
  seatNumber: number;
  compact: boolean;
  selected: boolean;
  onSelectGuest: (guestId: string | null) => void;
  tableRotation: number;
  nameOutward: NameOutward;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `canvas-guest-${guest.id}`,
    data: { type: "assignedGuest", guestId: guest.id, tableId, principalSeat },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      role="button"
      tabIndex={0}
      aria-label={`${guest.name}, asiento ${seatNumber}`}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectGuest(guest.id);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectGuest(guest.id);
      }}
      className={`pointer-events-auto flex h-full w-full touch-none cursor-pointer select-none items-center justify-center ${isDragging ? "opacity-40" : ""}`}
    >
      <SeatAvatar
        guest={guest}
        seatNumber={seatNumber}
        seatCount={guestSeatsLocal(guest)}
        sizePx={sizePx}
        compact={compact}
        selected={selected}
        tableRotation={tableRotation}
        omitInlineSeatNumber
        nameOutward={nameOutward}
      />
    </div>
  );
}

export const TableSeatRing = React.memo(function TableSeatRing({
  tableId,
  shape,
  maxSeats,
  width,
  height,
  zoom,
  prefs,
  assignments,
  guests,
  selectedGuestId,
  onSelectGuest,
  tableRotation = 0,
}: {
  tableId: string;
  shape: TableShape;
  maxSeats: number;
  width: number;
  height: number;
  zoom: number;
  prefs?: SeatingCanvasPrefs | null;
  assignments: TableSeatRingAssignment[];
  guests: TableSeatRingGuest[];
  selectedGuestId: string | null;
  onSelectGuest: (guestId: string | null) => void;
  tableRotation?: number;
}) {
  const { avatarPx, compact } = useSeatPositioning({ shape, maxSeats, width, height, zoom, prefs });
  const guestById = useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);
  const owners = useMemo(
    () => buildSeatOwners(assignments, guestById, maxSeats),
    [assignments, guestById, maxSeats]
  );

  const labelCounter = Math.abs(tableRotation) >= 2 ? -tableRotation : 0;
  const labelRotateStyle = labelCounter !== 0 ? ({ transform: `rotate(${labelCounter}deg)` } as const) : undefined;

  const lines = useMemo(() => {
    const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const [seatIdx, owner] of owners) {
      if (owner.kind !== "reserved") continue;
      const s1 = seatSlotPixelForTier(shape, maxSeats, width, height, seatIdx, "reserved");
      const s2 = seatSlotPixelForTier(shape, maxSeats, width, height, owner.principalSeat, "primary");
      out.push({ x1: s1.cx, y1: s1.cy, x2: s2.cx, y2: s2.cy });
    }
    return out;
  }, [owners, shape, maxSeats, width, height]);

  const seatIndices = useMemo(() => Array.from({ length: maxSeats }, (_, i) => i + 1), [maxSeats]);

  return (
    <div className="absolute inset-0 overflow-visible pointer-events-none">
      <div className="pointer-events-none absolute inset-0 z-10 overflow-visible">
        <svg className="overflow-visible" width={width} height={height} aria-hidden>
          {lines.map((l, i) => (
            <line
              key={i}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="rgba(120,113,108,0.35)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>

      <div className="absolute inset-0 z-[18] overflow-visible">
        {seatIndices.map((seatIndex) => {
          const owner = owners.get(seatIndex);
          const tier = !owner ? "empty" : owner.kind === "reserved" ? "reserved" : "primary";
          const pos = seatSlotPixelForTier(shape, maxSeats, width, height, seatIndex, tier);
          const hitSize =
            tier === "primary"
              ? Math.max(Math.round(avatarPx * 1.6), 60)
              : tier === "reserved"
                ? Math.max(52, Math.round(avatarPx * 0.95) + 22)
                : 56;

          const zClass = tier === "primary" ? "z-[30]" : tier === "reserved" ? "z-[15]" : "z-10";
          const disabledDrop = owner?.kind === "reserved";
          const posEmpty =
            tier === "primary" || tier === "reserved"
              ? seatSlotPixelForTier(shape, maxSeats, width, height, seatIndex, "empty")
              : null;

          return (
            <SeatDropTarget
              key={seatIndex}
              tableId={tableId}
              seatIndex={seatIndex}
              disabled={disabledDrop}
              cx={pos.cx}
              cy={pos.cy}
              hitSize={hitSize}
            >
              <div
                className={`relative flex h-full w-full items-center justify-center ${zClass}`}
                onPointerDown={(e) => {
                  if (tier === "primary" || tier === "reserved") e.stopPropagation();
                }}
                onClick={(e) => {
                  if (tier === "primary" && owner?.kind === "primary") {
                    e.stopPropagation();
                    onSelectGuest(owner.guest.id);
                  }
                }}
              >
                {tier === "primary" && owner?.kind === "primary" && posEmpty && (
                  <>
                    <div
                      className="pointer-events-none absolute left-1/2 top-1/2 z-[25] flex flex-col items-center"
                      style={{
                        transform:
                          labelCounter !== 0
                            ? `translate(calc(-50% + ${posEmpty.cx - pos.cx}px), calc(-50% + ${posEmpty.cy - pos.cy}px)) rotate(${labelCounter}deg)`
                            : `translate(calc(-50% + ${posEmpty.cx - pos.cx}px), calc(-50% + ${posEmpty.cy - pos.cy}px))`,
                        transformOrigin: "center center",
                      }}
                    >
                      <SeatNumber variant="ring" value={seatIndex} />
                    </div>
                    <DraggablePrimaryAvatar
                      guest={owner.guest}
                      tableId={tableId}
                      principalSeat={owner.principalSeat}
                      sizePx={avatarPx}
                      seatNumber={seatIndex}
                      compact={compact}
                      selected={selectedGuestId === owner.guest.id}
                      onSelectGuest={onSelectGuest}
                      tableRotation={tableRotation}
                      nameOutward={nameOutwardUnit(shape, pos.angle)}
                    />
                  </>
                )}
                {tier === "reserved" && owner?.kind === "reserved" && posEmpty && (
                  <button
                    type="button"
                    className="relative flex h-full w-full items-center justify-center outline-none pointer-events-auto"
                    aria-label={`Reservado para grupo de ${owner.guest.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGuest(owner.guest.id);
                    }}
                  >
                    <div
                      className="pointer-events-none absolute left-1/2 top-1/2 z-[1] flex flex-col items-center"
                      style={{
                        transform:
                          labelCounter !== 0
                            ? `translate(calc(-50% + ${posEmpty.cx - pos.cx}px), calc(-50% + ${posEmpty.cy - pos.cy}px)) rotate(${labelCounter}deg)`
                            : `translate(calc(-50% + ${posEmpty.cx - pos.cx}px), calc(-50% + ${posEmpty.cy - pos.cy}px))`,
                        transformOrigin: "center center",
                      }}
                    >
                      <SeatNumber variant="reserved" value={seatIndex} />
                    </div>
                    <span
                      className="relative z-[2] rounded-full border border-dashed border-stone-300/90 bg-stone-50/95 shadow-sm"
                      style={{ width: Math.max(20, avatarPx * 0.45), height: Math.max(20, avatarPx * 0.45) }}
                    />
                  </button>
                )}
                {tier === "empty" && (
                  <div className="flex flex-col items-center justify-center pt-0.5">
                    <div style={labelRotateStyle}>
                      <SeatNumber variant="empty" value={seatIndex} />
                    </div>
                  </div>
                )}
              </div>
            </SeatDropTarget>
          );
        })}
      </div>
    </div>
  );
});
