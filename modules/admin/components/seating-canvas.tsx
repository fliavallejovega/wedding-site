"use client";

import React, {
  useState,
  useRef,
  useTransition,
  useEffect,
  useMemo,
} from "react";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  Plus,
  Trash2,
  UserMinus,
  X,
  Loader2,
  ZoomIn,
  ZoomOut,
  Move,
  LayoutGrid,
  Music,
  Wine,
  ChevronUp,
  CircleDot,
  AlignJustify,
  Users,
  ChevronDown,
  Maximize2,
  RotateCw,
  Church,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  createTableAction,
  updateTableAction,
  deleteTableAction,
  assignGuestAction,
  removeGuestFromTableAction,
  removeAllGuestsFromAllTablesAction,
  moveGuestSeatBlockAction,
  autoArrangeSeatsAction,
} from "@/modules/admin/actions/seating";
import { patchGuestInlineAction } from "@/modules/admin/actions/guests";
import type { TableShape, CanvasElementType, GuestGender, GuestSide } from "@/types/database";
import { TableSeatRing } from "@/modules/admin/components/seating/table-seat-ring";
import { TableCenterLabel } from "@/modules/admin/components/seating/table-center-label";
import { countGuestSeats } from "@/modules/admin/components/seating/seat-assignment-engine";
import type { SeatingCanvasPrefs } from "@/modules/admin/components/seating/use-seat-positioning";

/** Inner logical canvas + padding so seat avatars outside tables are not clipped at scroll edges. */
const CANVAS_PAD_PX = 56;
const CANVAS_INNER_W = 1600;
const CANVAS_INNER_H = 1200;

const seatingCollisionDetection: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args);
  if (underPointer.length > 0) return underPointer;
  return closestCorners(args);
};

// ── Types ─────────────────────────────────────────────────────────────────────

type TableRow = {
  id: string;
  name: string;
  table_number: number | null;
  shape: TableShape;
  element_type: CanvasElementType;
  max_seats: number;
  x_position: number;
  y_position: number;
  width: number;
  height: number;
  rotation: number;
  color: string | null;
  notes: string | null;
  seating_canvas_prefs?: Record<string, unknown> | null;
};

type AssignmentRow = {
  id: string;
  table_id: string;
  guest_id: string;
  seat_number: number | null;
};

type GuestRow = {
  id: string;
  name: string;
  side: string | null;
  /** Icono novio/novia en el canvas; `side` = lado familiar (import). */
  seating_ceremony_side: GuestSide | null;
  approval_status: string | null;
  invitation_status: string | null;
  max_attendees: number;
  number_of_attendees: number;
  family_group: string | null;
  gender: GuestGender | null;
  avatar_url: string | null;
  avatar_style: string | null;
  confirmation_notes: string | null;
  dietary_notes: string | null;
};

interface Props {
  initialTables: TableRow[];
  initialAssignments: AssignmentRow[];
  guests: GuestRow[];
  weddingEventId?: string;
}

// ── Drag-state types ──────────────────────────────────────────────────────────

type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

type DragState =
  | { mode: "move"; tableId: string; startX: number; startY: number; origX: number; origY: number }
  | {
      mode: "resize";
      tableId: string;
      handle: ResizeHandle;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      rot: number;
    }
  | { mode: "rotate"; tableId: string; cx: number; cy: number; origRot: number; startAngle: number };

const MIN_SIZE = 30;
const MAX_SEATS_CAP = 500;

const PANEL_LAYOUT_STORAGE_KEY = "seating-canvas-panel-layout";
const DEFAULT_RIGHT_PANEL_WIDTH = 288;
const MIN_RIGHT_PANEL_WIDTH = 220;
const MAX_RIGHT_PANEL_WIDTH = 640;
const DEFAULT_DETAIL_PANEL_HEIGHT = 360;
const MIN_DETAIL_PANEL_HEIGHT = 140;
const MAX_DETAIL_PANEL_HEIGHT = 720;

type PanelLayoutPrefs = { rightWidth: number; detailHeight: number };

function clampPanel(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function readPanelLayoutPrefs(): PanelLayoutPrefs {
  if (typeof window === "undefined") {
    return { rightWidth: DEFAULT_RIGHT_PANEL_WIDTH, detailHeight: DEFAULT_DETAIL_PANEL_HEIGHT };
  }
  try {
    const raw = window.localStorage.getItem(PANEL_LAYOUT_STORAGE_KEY);
    if (!raw) throw new Error("empty");
    const parsed = JSON.parse(raw) as Partial<PanelLayoutPrefs>;
    return {
      rightWidth: clampPanel(
        parsed.rightWidth ?? DEFAULT_RIGHT_PANEL_WIDTH,
        MIN_RIGHT_PANEL_WIDTH,
        MAX_RIGHT_PANEL_WIDTH
      ),
      detailHeight: clampPanel(
        parsed.detailHeight ?? DEFAULT_DETAIL_PANEL_HEIGHT,
        MIN_DETAIL_PANEL_HEIGHT,
        MAX_DETAIL_PANEL_HEIGHT
      ),
    };
  } catch {
    return { rightWidth: DEFAULT_RIGHT_PANEL_WIDTH, detailHeight: DEFAULT_DETAIL_PANEL_HEIGHT };
  }
}

// ── Element catalogue ─────────────────────────────────────────────────────────

type ElementDef = {
  type: CanvasElementType;
  label: string;
  icon: React.ElementType;
  defaultShape: TableShape;
  defaultW: number;
  defaultH: number;
  defaultColor: string;
  isSeatable: boolean;
};

const ELEMENT_CATALOGUE: ElementDef[] = [
  { type: "stage",       label: "Escenario",     icon: Music,        defaultShape: "rectangle", defaultW: 260, defaultH: 100, defaultColor: "#fef9c3", isSeatable: false },
  { type: "altar",       label: "Altar",        icon: Church,       defaultShape: "rectangle", defaultW: 140, defaultH: 72,  defaultColor: "#fdf2f8", isSeatable: false },
  { type: "dance_floor", label: "Pista de baile", icon: Music,        defaultShape: "rectangle", defaultW: 200, defaultH: 200, defaultColor: "#ede9fe", isSeatable: false },
  { type: "bar",         label: "Bar",            icon: Wine,         defaultShape: "rectangle", defaultW: 180, defaultH: 60,  defaultColor: "#fef3c7", isSeatable: false },
  { type: "stairs",      label: "Escaleras",      icon: ChevronUp,    defaultShape: "rectangle", defaultW: 80,  defaultH: 60,  defaultColor: "#f1f5f9", isSeatable: false },
  { type: "wall",        label: "Pared/Muro",     icon: AlignJustify, defaultShape: "rectangle", defaultW: 200, defaultH: 20,  defaultColor: "#d4d4d4", isSeatable: false },
  { type: "column",      label: "Columna",        icon: CircleDot,    defaultShape: "round",     defaultW: 40,  defaultH: 40,  defaultColor: "#e2e8f0", isSeatable: false },
  { type: "space",       label: "Espacio libre",  icon: Maximize2,    defaultShape: "rectangle", defaultW: 160, defaultH: 100, defaultColor: "#f8fafc", isSeatable: false },
];

// ── Visuals ───────────────────────────────────────────────────────────────────

const ELEMENT_STYLES: Record<CanvasElementType, { bg: string; border: string; text: string }> = {
  table:       { bg: "#f5f5f4", border: "#d4d4d0", text: "#737373" },
  stage:       { bg: "#fef9c3", border: "#eab308", text: "#854d0e" },
  altar:       { bg: "#fdf2f8", border: "#f472b6", text: "#9d174d" },
  dance_floor: { bg: "#ede9fe", border: "#a78bfa", text: "#5b21b6" },
  bar:         { bg: "#fef3c7", border: "#f59e0b", text: "#92400e" },
  stairs:      { bg: "#f1f5f9", border: "#94a3b8", text: "#475569" },
  wall:        { bg: "#d4d4d4", border: "#a3a3a3", text: "#404040" },
  column:      { bg: "#e2e8f0", border: "#94a3b8", text: "#334155" },
  space:       { bg: "#f8fafc", border: "#cbd5e1", text: "#94a3b8" },
};

function occupancyColor(occupied: number, max: number) {
  if (occupied === 0)   return { bg: "#f5f5f4", border: "#d4d4d0", text: "#737373" };
  if (occupied > max)   return { bg: "#fef2f2", border: "#f87171", text: "#dc2626" };
  if (occupied === max) return { bg: "#f0fdf4", border: "#4ade80", text: "#16a34a" };
  return                       { bg: "#fffbeb", border: "#fbbf24", text: "#d97706" };
}

function guestSeats(g: GuestRow) {
  return countGuestSeats({
    id: g.id,
    invitation_status: g.invitation_status,
    max_attendees: g.max_attendees,
    number_of_attendees: g.number_of_attendees,
  });
}

// ── Resize cursor map ─────────────────────────────────────────────────────────

const RESIZE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nw-resize", n: "n-resize", ne: "ne-resize",
  e: "e-resize", se: "se-resize", s: "s-resize",
  sw: "sw-resize", w: "w-resize",
};

// ── Draggable guest chip ──────────────────────────────────────────────────────

function DraggableGuest({ guest }: { guest: GuestRow }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `guest-${guest.id}`,
    data: { type: "guest", guestId: guest.id },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border cursor-grab active:cursor-grabbing transition-all text-xs ${
        isDragging ? "opacity-30" : "bg-white border-neutral-200 hover:border-neutral-400 hover:shadow-sm"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-neutral-800 truncate">{guest.name}</p>
        {guest.family_group && <p className="text-neutral-400 truncate">{guest.family_group}</p>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {guest.side && (
          <span
            className="max-w-[6rem] truncate whitespace-nowrap text-[10px] text-neutral-500"
            title="Lado en la boda (familia del import)"
          >
            Lado {guest.side}
          </span>
        )}
        <span className="text-neutral-400 font-medium">{guestSeats(guest)}</span>
      </div>
    </div>
  );
}

// ── Canvas item (droppable + selectable + move/resize/rotate handles) ─────────

function CanvasItem({
  table,
  assignedGuests,
  tableAssignments,
  zoom,
  selectedGuestId,
  onSelectGuest,
  isSelected,
  onSelect,
  onMoveStart,
  onResizeStart,
  onRotateStart,
}: {
  table: TableRow;
  assignedGuests: GuestRow[];
  tableAssignments: AssignmentRow[];
  zoom: number;
  selectedGuestId: string | null;
  onSelectGuest: (guestId: string | null) => void;
  isSelected: boolean;
  onSelect: () => void;
  onMoveStart: (e: React.PointerEvent, tableId: string) => void;
  onResizeStart: (e: React.PointerEvent, tableId: string, handle: ResizeHandle) => void;
  onRotateStart: (e: React.PointerEvent, tableId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `table-${table.id}`,
    data: { type: "table", tableId: table.id },
  });

  const isTable = table.element_type === "table";
  const guestCount = assignedGuests.length;
  const occupied = assignedGuests.reduce((s, g) => s + guestSeats(g), 0);
  const colors = isTable ? occupancyColor(occupied, table.max_seats) : ELEMENT_STYLES[table.element_type];
  const bg = table.color ?? (isOver ? "#fef3c7" : colors.bg);
  const borderColor = isSelected ? "#2563eb" : (isOver ? "#f59e0b" : colors.border);
  const textColor = colors.text;
  const label = table.table_number ? `#${table.table_number} ${table.name}` : table.name;
  const prefs = (table.seating_canvas_prefs ?? null) as SeatingCanvasPrefs | null;

  const tableArea = table.width * table.height;
  const minTableDim = Math.min(table.width, table.height);
  const denseCenter =
    isTable &&
    (table.max_seats > 10 || tableArea < 42_000 || (table.max_seats > 8 && minTableDim < 190));

  const unseatedNames = isTable
    ? assignedGuests
        .filter((g) => {
          const a = tableAssignments.find((x) => x.guest_id === g.id);
          return !a || a.seat_number == null;
        })
        .map((g) => g.name)
    : [];

  const HANDLE = 6;

  const resizeHandles: { h: ResizeHandle; top: string; left: string; transform: string }[] = [
    { h: "nw", top: "0",   left: "0",   transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "n",  top: "0",   left: "50%", transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "ne", top: "0",   left: "100%",transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "e",  top: "50%", left: "100%",transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "se", top: "100%",left: "100%",transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "s",  top: "100%",left: "50%", transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "sw", top: "100%",left: "0",   transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
    { h: "w",  top: "50%", left: "0",   transform: `translate(-${HANDLE}px, -${HANDLE}px)` },
  ];

  return (
    <div
      ref={(el) => {
        if (isTable) setNodeRef(el);
      }}
      style={{
        left: table.x_position,
        top: table.y_position,
        width: table.width,
        height: table.height,
        transform: `rotate(${table.rotation}deg)`,
        backgroundColor: bg,
        borderColor,
        borderRadius: table.shape === "round" ? "50%" : "6px",
        borderWidth: isSelected ? 2 : 2,
        borderStyle: table.element_type === "space" ? "dashed" : "solid",
        zIndex: isSelected ? 20 : 1,
        overflow: "visible",
      }}
      className={`absolute flex flex-col items-center justify-center select-none ${
        isOver ? "shadow-lg" : isSelected ? "shadow-xl" : "hover:shadow-md"
      } transition-shadow`}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).dataset.handle) return;
        if ((e.target as HTMLElement).closest("[data-no-table-drag]")) return;
        onMoveStart(e, table.id);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if ((e.target as HTMLElement).closest("[data-no-table-drag]")) return;
        onSelectGuest(null);
        onSelect();
      }}
    >
      {isTable && table.max_seats > 0 ? (
        <>
          <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center px-1">
            <TableCenterLabel
              label={label}
              occupied={occupied}
              maxSeats={table.max_seats}
              guestCount={guestCount}
              textColor={textColor}
              unseatedNames={unseatedNames}
              dense={denseCenter}
            />
          </div>
          <div data-no-table-drag className="absolute inset-0 z-[4] overflow-visible pointer-events-none">
            <TableSeatRing
              tableId={table.id}
              shape={table.shape}
              maxSeats={table.max_seats}
              width={table.width}
              height={table.height}
              zoom={zoom}
              prefs={prefs}
              assignments={tableAssignments.map((a) => ({ guest_id: a.guest_id, seat_number: a.seat_number }))}
              guests={assignedGuests}
              selectedGuestId={selectedGuestId}
              onSelectGuest={onSelectGuest}
              tableRotation={table.rotation ?? 0}
            />
          </div>
        </>
      ) : (
        <>
          <p className="text-xs font-semibold text-center px-2 leading-tight pointer-events-none truncate max-w-full" style={{ color: textColor }}>
            {label}
          </p>
          {isTable && (
            <p className="text-[10px] mt-0.5 pointer-events-none text-center leading-tight px-1" style={{ color: textColor }}>
              <span className="block font-semibold tabular-nums">
                {occupied}/{table.max_seats} asientos
              </span>
              <span className="block opacity-90">
                {guestCount} {guestCount === 1 ? "invitado" : "invitados"}
              </span>
            </p>
          )}
        </>
      )}

      {isSelected && (
        <>
          <div
            data-handle="rotate"
            onPointerDown={(e) => { e.stopPropagation(); onRotateStart(e, table.id); }}
            title="Rotar"
            style={{
              position: "absolute",
              top: "-36px",
              left: "50%",
              transform: "translateX(-50%)",
              width: 22,
              height: 22,
              borderRadius: "50%",
              background: "#2563eb",
              border: "2px solid white",
              boxShadow: "0 1px 4px rgba(0,0,0,.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "grab",
              zIndex: 30,
            }}
          >
            <RotateCw size={11} color="white" />
          </div>

          <div
            style={{
              position: "absolute",
              top: "-20px",
              left: "50%",
              transform: "translateX(-50%)",
              width: 2,
              height: 20,
              background: "#2563eb",
              pointerEvents: "none",
            }}
          />

          {resizeHandles.map(({ h, top, left, transform }) => (
            <div
              key={h}
              data-handle={`resize-${h}`}
              onPointerDown={(e) => { e.stopPropagation(); onResizeStart(e, table.id, h); }}
              style={{
                position: "absolute",
                top,
                left,
                transform,
                width: HANDLE * 2,
                height: HANDLE * 2,
                background: "white",
                border: "2px solid #2563eb",
                borderRadius: 2,
                cursor: RESIZE_CURSORS[h],
                zIndex: 30,
                boxShadow: "0 1px 3px rgba(0,0,0,.2)",
              }}
            />
          ))}
        </>
      )}
    </div>
  );
}

// ── Panel resize dividers ─────────────────────────────────────────────────────

function ResizeDivider({
  orientation,
  onResizeStart,
}: {
  orientation: "horizontal" | "vertical";
  onResizeStart: (e: React.PointerEvent) => void;
}) {
  const horizontal = orientation === "horizontal";
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={horizontal ? "Ajustar altura del panel superior" : "Ajustar ancho del panel lateral"}
      title={horizontal ? "Arrastra para cambiar la altura" : "Arrastra para cambiar el ancho"}
      onPointerDown={onResizeStart}
      className={
        horizontal
          ? "group relative h-1.5 flex-shrink-0 cursor-row-resize bg-neutral-100 hover:bg-blue-100 active:bg-blue-200 transition-colors touch-none"
          : "group relative w-1.5 flex-shrink-0 cursor-col-resize bg-neutral-200 hover:bg-blue-200 active:bg-blue-300 transition-colors touch-none"
      }
    >
      <span
        className={
          horizontal
            ? "pointer-events-none absolute left-1/2 top-1/2 h-0.5 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-300 opacity-0 transition-opacity group-hover:opacity-100"
            : "pointer-events-none absolute left-1/2 top-1/2 h-10 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-400 opacity-0 transition-opacity group-hover:opacity-100"
        }
      />
    </div>
  );
}

// ── Family group section ──────────────────────────────────────────────────────

function GuestGroup({ label, guests, defaultOpen = true }: { label: string; guests: GuestRow[]; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        className="w-full flex items-center justify-between py-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 hover:text-neutral-600"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-1.5">
          <Users className="h-3 w-3" />
          {label}
          <span className="font-normal normal-case">({guests.length})</span>
        </span>
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {open && (
        <div className="space-y-1 pb-2">
          {guests.map((g) => <DraggableGuest key={g.id} guest={g} />)}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function SeatingCanvas({ initialTables, initialAssignments, guests, weddingEventId }: Props) {
  const router = useRouter();
  const [tables, setTables] = useState<TableRow[]>(
    initialTables.map((t) => ({ ...t, element_type: t.element_type ?? "table" }))
  );
  const [assignments, setAssignments] = useState<AssignmentRow[]>(initialAssignments);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showElements, setShowElements] = useState(false);
  const [guestFilter, setGuestFilter] = useState("");
  const [guestSideFilter, setGuestSideFilter] = useState<"all" | "novio" | "novia">("all");
  const [groupBy, setGroupBy] = useState<"family" | "side" | "none">("family");
  const [showOnlyUngrouped, setShowOnlyUngrouped] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [activeGuestId, setActiveGuestId] = useState<string | null>(null);
  const [guestMoveSeat, setGuestMoveSeat] = useState("");
  const [rightPanelWidth, setRightPanelWidth] = useState(DEFAULT_RIGHT_PANEL_WIDTH);
  const [detailPanelHeight, setDetailPanelHeight] = useState(DEFAULT_DETAIL_PANEL_HEIGHT);
  const panelLayoutHydrated = useRef(false);
  useEffect(() => {
    setGuestMoveSeat("");
  }, [selectedGuestId]);

  useEffect(() => {
    const prefs = readPanelLayoutPrefs();
    setRightPanelWidth(prefs.rightWidth);
    setDetailPanelHeight(prefs.detailHeight);
    panelLayoutHydrated.current = true;
  }, []);

  useEffect(() => {
    if (!panelLayoutHydrated.current) return;
    window.localStorage.setItem(
      PANEL_LAYOUT_STORAGE_KEY,
      JSON.stringify({ rightWidth: rightPanelWidth, detailHeight: detailPanelHeight })
    );
  }, [rightPanelWidth, detailPanelHeight]);

  const seatEventId = weddingEventId;

  const [localGuestPatch, setLocalGuestPatch] = useState<Record<string, Partial<GuestRow>>>({});

  const dragRef = useRef<DragState | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const tablesRef = useRef(tables);
  /** Counts optimistic assignments in flight; prevents server refresh from overwriting them. */
  const pendingCount = useRef(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 10 } })
  );

  // ── Derived ───────────────────────────────────────────────────────────────

  const effectiveGuests = useMemo(
    () => guests.map((g) => (localGuestPatch[g.id] ? { ...g, ...localGuestPatch[g.id] } : g)),
    [guests, localGuestPatch]
  );
  const effectiveGuestById = useMemo(
    () => new Map(effectiveGuests.map((g) => [g.id, g])),
    [effectiveGuests]
  );
  const tableGuestMap = useMemo(() => {
    const map: Record<string, GuestRow[]> = {};
    for (const a of assignments) {
      const g = effectiveGuestById.get(a.guest_id);
      if (g) map[a.table_id] = [...(map[a.table_id] ?? []), g];
    }
    return map;
  }, [assignments, effectiveGuestById]);
  const assignedIds = useMemo(
    () => new Set(assignments.map((a) => a.guest_id)),
    [assignments]
  );
  const unassigned = guests
    .filter((g) => !assignedIds.has(g.id))
    .filter(
      (g) =>
        g.name.toLowerCase().includes(guestFilter.toLowerCase()) &&
        (guestSideFilter === "all" || g.side === guestSideFilter) &&
        (!showOnlyUngrouped || !g.family_group)
    );

  const realTables = tables.filter((t) => t.element_type === "table");
  const totalSeats = realTables.reduce((s, t) => s + t.max_seats, 0);
  const totalOccupied = realTables.reduce(
    (s, t) => s + (tableGuestMap[t.id] ?? []).reduce((ss, g) => ss + guestSeats(g), 0),
    0
  );

  const selectedGuest = selectedGuestId ? effectiveGuests.find((g) => g.id === selectedGuestId) ?? null : null;
  const selectedGuestAssignment = selectedGuestId
    ? assignments.find((a) => a.guest_id === selectedGuestId) ?? null
    : null;
  const selectedTable = tables.find((t) => t.id === selectedId) ?? null;
  const selectedGuests = selectedTable ? tableGuestMap[selectedTable.id] ?? [] : [];
  const selectedGuestTable =
    selectedGuestAssignment && selectedGuestId
      ? tables.find((t) => t.id === selectedGuestAssignment.table_id) ?? null
      : null;
  const selectedOccupied = selectedGuests.reduce((s, g) => s + guestSeats(g), 0);

  function groupGuests(list: GuestRow[]): { label: string; guests: GuestRow[] }[] {
    if (groupBy === "none") return [{ label: "Todos", guests: list }];
    const key = groupBy === "family"
      ? (g: GuestRow) => g.family_group ?? (g.side ? `Lado ${g.side}` : "Sin grupo")
      : (g: GuestRow) => g.side ?? "Sin lado";
    const map = new Map<string, GuestRow[]>();
    for (const g of list) { const k = key(g); map.set(k, [...(map.get(k) ?? []), g]); }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([label, guests]) => ({ label, guests }));
  }
  const groups = groupGuests(unassigned);

  // ── Pointer drag handlers ─────────────────────────────────────────────────

  function handleMoveStart(e: React.PointerEvent, tableId: string) {
    e.preventDefault();
    e.stopPropagation();
    const t = tables.find((t) => t.id === tableId);
    if (!t) return;
    dragRef.current = { mode: "move", tableId, startX: e.clientX, startY: e.clientY, origX: t.x_position, origY: t.y_position };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handleResizeStart(e: React.PointerEvent, tableId: string, handle: ResizeHandle) {
    e.preventDefault();
    e.stopPropagation();
    const t = tables.find((t) => t.id === tableId);
    if (!t) return;
    dragRef.current = {
      mode: "resize", tableId, handle,
      startX: e.clientX, startY: e.clientY,
      origX: t.x_position, origY: t.y_position,
      origW: t.width, origH: t.height,
      rot: t.rotation,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handleRotateStart(e: React.PointerEvent, tableId: string) {
    e.preventDefault();
    e.stopPropagation();
    const t = tables.find((t) => t.id === tableId);
    if (!t || !canvasWrapRef.current) return;
    const wrap = canvasWrapRef.current;
    const rect = wrap.getBoundingClientRect();
    const cx = rect.left - wrap.scrollLeft + (t.x_position + t.width / 2) * zoom;
    const cy = rect.top  - wrap.scrollTop  + (t.y_position + t.height / 2) * zoom;
    const startAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
    dragRef.current = { mode: "rotate", tableId, cx, cy, origRot: t.rotation, startAngle };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  useEffect(() => { tablesRef.current = tables; });

  // Sync server assignments into local state after router.refresh(), but only when
  // no optimistic updates are in-flight (prevents overwriting pending UI state).
  const prevInitAssignRef = useRef(initialAssignments);
  useEffect(() => {
    if (prevInitAssignRef.current === initialAssignments) return;
    prevInitAssignRef.current = initialAssignments;
    if (pendingCount.current === 0) {
      setAssignments(initialAssignments);
    }
  }, [initialAssignments]);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;

      if (d.mode === "move") {
        const dx = (e.clientX - d.startX) / zoom;
        const dy = (e.clientY - d.startY) / zoom;
        setTables((prev) =>
          prev.map((t) =>
            t.id === d.tableId
              ? { ...t, x_position: Math.max(0, d.origX + dx), y_position: Math.max(0, d.origY + dy) }
              : t
          )
        );
      } else if (d.mode === "resize") {
        const screenDx = (e.clientX - d.startX) / zoom;
        const screenDy = (e.clientY - d.startY) / zoom;

        // Convert screen delta to element-local delta using inverse rotation
        const rad = (-d.rot * Math.PI) / 180;
        const localDx = screenDx * Math.cos(rad) - screenDy * Math.sin(rad);
        const localDy = screenDx * Math.sin(rad) + screenDy * Math.cos(rad);

        setTables((prev) =>
          prev.map((t) => {
            if (t.id !== d.tableId) return t;
            let x = d.origX, y = d.origY, w = d.origW, h = d.origH;
            const h_ = d.handle;

            if (h_.includes("e")) w = Math.max(MIN_SIZE, d.origW + localDx);
            if (h_.includes("s")) h = Math.max(MIN_SIZE, d.origH + localDy);
            if (h_.includes("w")) {
              const newW = Math.max(MIN_SIZE, d.origW - localDx);
              x = d.origX + (d.origW - newW);
              w = newW;
            }
            if (h_.includes("n")) {
              const newH = Math.max(MIN_SIZE, d.origH - localDy);
              y = d.origY + (d.origH - newH);
              h = newH;
            }

            return { ...t, x_position: x, y_position: y, width: Math.round(w), height: Math.round(h) };
          })
        );
      } else if (d.mode === "rotate") {
        const currentAngle = Math.atan2(e.clientY - d.cy, e.clientX - d.cx);
        const deltaRad = currentAngle - d.startAngle;
        let newRot = d.origRot + (deltaRad * 180) / Math.PI;
        // Snap to 45° increments when holding Shift
        if (e.shiftKey) newRot = Math.round(newRot / 45) * 45;
        setTables((prev) =>
          prev.map((t) => (t.id === d.tableId ? { ...t, rotation: newRot } : t))
        );
      }
    }

    function onUp(e: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;

      const t = tablesRef.current.find((t) => t.id === d.tableId);
      if (!t) return;

      if (d.mode === "move") {
        const dx = (e.clientX - d.startX) / zoom;
        const dy = (e.clientY - d.startY) / zoom;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
        startTransition(async () => {
          await updateTableAction(d.tableId, {
            x_position: Math.max(0, Math.round(d.origX + dx)),
            y_position: Math.max(0, Math.round(d.origY + dy)),
          });
        });
      } else if (d.mode === "resize") {
        startTransition(async () => {
          await updateTableAction(d.tableId, {
            x_position: Math.round(t.x_position),
            y_position: Math.round(t.y_position),
            width: t.width,
            height: t.height,
          });
        });
      } else if (d.mode === "rotate") {
        startTransition(async () => {
          await updateTableAction(d.tableId, { rotation: Math.round(t.rotation) });
        });
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);

  // ── Zoom ─────────────────────────────────────────────────────────────────

  function handleWheel(e: React.WheelEvent) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) => Math.min(2, Math.max(0.3, z - e.deltaY * 0.001)));
  }

  function changeZoom(d: number) {
    setZoom((z) => Math.min(2, Math.max(0.3, Math.round((z + d) * 10) / 10)));
  }

  // ── dnd-kit ───────────────────────────────────────────────────────────────

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current;
    if (data?.type === "guest" || data?.type === "assignedGuest") {
      setActiveGuestId(data.guestId as string);
    }
  }

  function mergeAssignment(
    prev: AssignmentRow[],
    partial: { guestId: string; tableId: string; seatNumber: number | null }
  ): AssignmentRow[] {
    const ex = prev.find((a) => a.guest_id === partial.guestId);
    return [
      ...prev.filter((a) => a.guest_id !== partial.guestId),
      {
        id: ex?.id ?? crypto.randomUUID(),
        table_id: partial.tableId,
        guest_id: partial.guestId,
        seat_number: partial.seatNumber,
      },
    ];
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveGuestId(null);
    if (!over) return;
    const aData = active.data.current;
    const oData = over.data.current;

    if (aData?.type === "guest" && oData?.type === "seat") {
      const guestId = aData.guestId as string;
      const tableId = oData.tableId as string;
      const seatIndex = oData.seatIndex as number;
      const prevAssignments = assignments;
      pendingCount.current++;
      setAssignments((prev) => mergeAssignment(prev, { guestId, tableId, seatNumber: seatIndex }));
      startTransition(async () => {
        try {
          const res = await assignGuestAction(tableId, guestId, { targetSeatNumber: seatIndex, weddingEventId: seatEventId });
          if ("error" in res) {
            setAssignments(prevAssignments);
            toast.error(res.error);
          } else if (res.success) {
            setAssignments((prev) => prev.map((a) => a.guest_id === guestId && a.table_id === tableId ? { ...a, seat_number: res.seat_number ?? seatIndex } : a));
            toast.success("Invitado asignado.");
          }
        } finally {
          pendingCount.current--;
          void router.refresh();
        }
      });
      return;
    }

    if (aData?.type === "guest" && oData?.type === "table") {
      const guestId = aData.guestId as string;
      const tableId = oData.tableId as string;
      const prevAssignments = assignments;
      pendingCount.current++;
      setAssignments((prev) => mergeAssignment(prev, { guestId, tableId, seatNumber: null }));
      startTransition(async () => {
        try {
          const res = await assignGuestAction(tableId, guestId, { weddingEventId: seatEventId });
          if ("error" in res) {
            setAssignments(prevAssignments);
            toast.error(res.error);
          } else if (res.success) {
            setAssignments((prev) => prev.map((a) => a.guest_id === guestId && a.table_id === tableId ? { ...a, seat_number: res.seat_number ?? null } : a));
            toast.success("Invitado asignado.");
          }
        } finally {
          pendingCount.current--;
          void router.refresh();
        }
      });
      return;
    }

    if (aData?.type === "assignedGuest" && oData?.type === "seat") {
      const guestId = aData.guestId as string;
      const sourceTable = aData.tableId as string;
      const targetTable = oData.tableId as string;
      const seatIndex = oData.seatIndex as number;
      const prevAssignments = assignments;
      pendingCount.current++;
      setAssignments((prev) => mergeAssignment(prev, { guestId, tableId: targetTable, seatNumber: seatIndex }));
      startTransition(async () => {
        try {
          if (sourceTable === targetTable) {
            const res = await moveGuestSeatBlockAction(guestId, seatIndex, seatEventId);
            if ("error" in res) {
              setAssignments(prevAssignments);
              toast.error(res.error);
            } else if (res.success) {
              setAssignments((prev) => prev.map((a) => a.guest_id === guestId ? { ...a, seat_number: res.seat_number ?? seatIndex } : a));
            }
          } else {
            const res = await assignGuestAction(targetTable, guestId, { targetSeatNumber: seatIndex, weddingEventId: seatEventId });
            if ("error" in res) {
              setAssignments(prevAssignments);
              toast.error(res.error);
            } else if (res.success) {
              setAssignments((prev) => mergeAssignment(prev, { guestId, tableId: targetTable, seatNumber: res.seat_number ?? seatIndex }));
            }
          }
        } finally {
          pendingCount.current--;
          void router.refresh();
        }
      });
      return;
    }

    if (aData?.type === "assignedGuest" && oData?.type === "table") {
      const guestId = aData.guestId as string;
      const sourceTable = aData.tableId as string;
      const targetTable = oData.tableId as string;
      if (sourceTable === targetTable) return;
      const prevAssignments = assignments;
      pendingCount.current++;
      setAssignments((prev) => mergeAssignment(prev, { guestId, tableId: targetTable, seatNumber: null }));
      startTransition(async () => {
        try {
          const res = await assignGuestAction(targetTable, guestId, { weddingEventId: seatEventId });
          if ("error" in res) {
            setAssignments(prevAssignments);
            toast.error(res.error);
          } else if (res.success) {
            setAssignments((prev) => prev.map((a) => a.guest_id === guestId && a.table_id === targetTable ? { ...a, seat_number: res.seat_number ?? null } : a));
            toast.success("Invitado movido de mesa.");
          }
        } finally {
          pendingCount.current--;
          void router.refresh();
        }
      });
    }
  }

  async function handleRemoveGuest(guestId: string) {
    startTransition(async () => {
      const res = await removeGuestFromTableAction(guestId, seatEventId);
      if ("error" in res) toast.error(res.error);
      else {
        setAssignments((prev) => prev.filter((a) => a.guest_id !== guestId));
        setSelectedGuestId(null);
        toast.success("Invitado quitado de la mesa. Vuelve a aparecer en el roster sin asignar.");
      }
    });
  }

  async function handleRemoveAllGuestsFromAllTables() {
    if (assignments.length === 0) return;
    if (
      !confirm(
        "¿Quitar a todos los invitados de todas las mesas? Esta acción no elimina invitados ni mesas, solo borra las asignaciones al plano."
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await removeAllGuestsFromAllTablesAction(seatEventId);
      if ("error" in res) toast.error(res.error);
      else {
        setAssignments([]);
        setSelectedGuestId(null);
        toast.success("Todos los invitados fueron quitados de las mesas.");
      }
    });
  }

  async function handleDeleteTable(tableId: string) {
    if (!confirm("¿Eliminar este elemento?")) return;
    startTransition(async () => {
      const res = await deleteTableAction(tableId);
      if ("error" in res) toast.error(res.error);
      else {
        setTables((p) => p.filter((t) => t.id !== tableId));
        setAssignments((p) => p.filter((a) => a.table_id !== tableId));
        setSelectedId(null);
      }
    });
  }

  async function addElement(def: ElementDef) {
    const fd = new FormData();
    fd.set("name", def.label);
    fd.set("shape", def.defaultShape);
    fd.set("max_seats", "0");
    fd.set("x_position", String(80 + Math.floor(Math.random() * 200)));
    fd.set("y_position", String(80 + Math.floor(Math.random() * 200)));
    fd.set("width", String(def.defaultW));
    fd.set("height", String(def.defaultH));
    fd.set("color", def.defaultColor);
    if (seatEventId) fd.set("wedding_event_id", seatEventId);
    startTransition(async () => {
      const res = await createTableAction(fd, def.type);
      if ("error" in res) toast.error(res.error);
      else { toast.success(`${def.label} añadido.`); setShowElements(false); window.location.reload(); }
    });
  }

  async function handleCreateTable(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const shape = fd.get("shape") as TableShape;
    fd.set("width", shape === "round" ? "120" : "160");
    fd.set("height", shape === "round" ? "120" : "90");
    if (seatEventId) fd.set("wedding_event_id", seatEventId);
    startTransition(async () => {
      const res = await createTableAction(fd, "table");
      if ("error" in res) toast.error(res.error);
      else { toast.success("Mesa creada."); setShowCreate(false); window.location.reload(); }
    });
  }

  const activeGuest = activeGuestId ? guests.find((g) => g.id === activeGuestId) : null;

  const showRightDetail =
    !!(selectedGuest && selectedGuestAssignment && selectedGuest) || !!selectedTable;

  function beginPanelWidthResize(e: React.PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = rightPanelWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const onMove = (ev: PointerEvent) => {
      setRightPanelWidth(
        clampPanel(startW + (startX - ev.clientX), MIN_RIGHT_PANEL_WIDTH, MAX_RIGHT_PANEL_WIDTH)
      );
    };
    const onUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function beginDetailHeightResize(e: React.PointerEvent) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = detailPanelHeight;
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    const onMove = (ev: PointerEvent) => {
      setDetailPanelHeight(
        clampPanel(startH + (ev.clientY - startY), MIN_DETAIL_PANEL_HEIGHT, MAX_DETAIL_PANEL_HEIGHT)
      );
    };
    const onUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <DndContext sensors={sensors} collisionDetection={seatingCollisionDetection} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex h-full min-h-0 overflow-hidden">

        {/* ── Canvas column ── */}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

          {/* Toolbar */}
          <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-neutral-200 flex-shrink-0 flex-wrap">
            <button onClick={() => { setShowCreate((v) => !v); setShowElements(false); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white text-xs font-medium rounded-lg hover:bg-neutral-700">
              <Plus className="h-3.5 w-3.5" /> Mesa
            </button>
            <button onClick={() => { setShowElements((v) => !v); setShowCreate(false); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-200 text-xs font-medium rounded-lg hover:border-neutral-400 text-neutral-600">
              <LayoutGrid className="h-3.5 w-3.5" /> Elementos
            </button>
            <button
              type="button"
              disabled={isPending || assignments.length === 0}
              onClick={handleRemoveAllGuestsFromAllTables}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-xs font-medium rounded-lg text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none"
              title="Quita todas las asignaciones mesa–invitado"
            >
              <UserMinus className="h-3.5 w-3.5" /> Quitar todos de mesas
            </button>
            <span className="text-xs text-neutral-400 border-l border-neutral-200 pl-2 ml-1">
              {realTables.length} mesas · {totalOccupied}/{totalSeats} asientos
            </span>

            {/* Selected info */}
            {selectedTable && (
              <span className="text-xs text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full ml-1">
                {selectedTable.name} — {Math.round(selectedTable.rotation)}° · {selectedTable.width}×{selectedTable.height}px
              </span>
            )}

            {/* Zoom */}
            <div className="ml-auto flex items-center gap-1">
              <button onClick={() => changeZoom(-0.1)} className="p-1.5 rounded hover:bg-neutral-100 text-neutral-500" title="Alejar"><ZoomOut className="h-3.5 w-3.5" /></button>
              <span className="text-xs text-neutral-500 w-10 text-center cursor-pointer select-none" onClick={() => setZoom(1)} title="Reset">{Math.round(zoom * 100)}%</span>
              <button onClick={() => changeZoom(0.1)} className="p-1.5 rounded hover:bg-neutral-100 text-neutral-500" title="Acercar"><ZoomIn className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          {/* Floating panels */}
          {showCreate && (
            <div className="absolute top-14 left-4 z-30 bg-white border border-neutral-200 rounded-xl shadow-lg p-4 w-72">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold">Nueva mesa</p>
                <button onClick={() => setShowCreate(false)} className="text-neutral-400 hover:text-neutral-700"><X className="h-4 w-4" /></button>
              </div>
              <form onSubmit={handleCreateTable} className="space-y-3">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Nombre</label>
                  <input name="name" required placeholder="Mesa 1" className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-xs text-neutral-500 mb-1">Número</label><input name="table_number" type="number" placeholder="1" className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none" /></div>
                  <div><label className="block text-xs text-neutral-500 mb-1">Asientos</label><input name="max_seats" type="number" defaultValue={10} min={1} max={100} className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none" /></div>
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Forma</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["round", "rectangle"] as const).map((s) => (
                      <label key={s} className="flex items-center gap-2 border border-neutral-200 rounded-lg px-3 py-2 cursor-pointer hover:border-neutral-400 text-xs">
                        <input type="radio" name="shape" value={s} defaultChecked={s === "round"} className="accent-neutral-900" />
                        {s === "round" ? "Redonda" : "Rectangular"}
                      </label>
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={isPending} className="w-full py-2 bg-neutral-900 text-white text-sm rounded-lg hover:bg-neutral-700 disabled:opacity-50 flex items-center justify-center gap-1.5">
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Crear mesa
                </button>
              </form>
            </div>
          )}

          {showElements && (
            <div className="absolute top-14 left-4 z-30 bg-white border border-neutral-200 rounded-xl shadow-lg p-4 w-72">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold">Elementos del plano</p>
                <button onClick={() => setShowElements(false)} className="text-neutral-400 hover:text-neutral-700"><X className="h-4 w-4" /></button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ELEMENT_CATALOGUE.map((def) => (
                  <button key={`${def.type}-${def.label}`} onClick={() => addElement(def)} disabled={isPending}
                    className="flex flex-col items-center gap-1.5 border border-neutral-200 rounded-lg p-3 hover:border-neutral-400 hover:bg-neutral-50 text-xs text-neutral-700 disabled:opacity-50 transition-colors">
                    <def.icon className="h-5 w-5 text-neutral-500" />
                    {def.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Canvas */}
          <div
            ref={canvasWrapRef}
            className="relative flex-1 overflow-auto"
            style={{ backgroundColor: "#faf9f7" }}
            onWheel={handleWheel}
            onClick={() => {
              setSelectedId(null);
              setSelectedGuestId(null);
            }}
          >
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                position: "relative",
                width: CANVAS_INNER_W,
                height: CANVAS_INNER_H,
                padding: CANVAS_PAD_PX,
                boxSizing: "content-box",
                backgroundImage: "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
                backgroundSize: "28px 28px",
              }}
            >
              {tables.map((table) => (
                <CanvasItem
                  key={table.id}
                  table={table}
                  assignedGuests={tableGuestMap[table.id] ?? []}
                  tableAssignments={assignments.filter((a) => a.table_id === table.id)}
                  zoom={zoom}
                  selectedGuestId={selectedGuestId}
                  onSelectGuest={(gid) => {
                    setSelectedGuestId(gid);
                    if (gid) setSelectedId(table.id);
                  }}
                  isSelected={selectedId === table.id}
                  onSelect={() => setSelectedId(table.id)}
                  onMoveStart={handleMoveStart}
                  onResizeStart={handleResizeStart}
                  onRotateStart={handleRotateStart}
                />
              ))}
              {tables.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center space-y-2 opacity-30">
                    <Move className="h-12 w-12 mx-auto" />
                    <p className="text-sm text-neutral-500">Crea tu primera mesa o elemento</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <ResizeDivider orientation="vertical" onResizeStart={beginPanelWidthResize} />

        {/* ── Right panel ── */}
        <div
          className="flex h-full min-h-0 flex-shrink-0 flex-col overflow-hidden border-l border-neutral-200 bg-white"
          style={{ width: rightPanelWidth }}
        >
          {showRightDetail && (
            <>
              <div
                className="flex min-h-0 flex-shrink-0 flex-col overflow-hidden bg-white"
                style={{ height: detailPanelHeight }}
              >
          {selectedGuest && selectedGuestAssignment && selectedGuest ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-neutral-900 text-sm truncate">{selectedGuest.name}</p>
                  <button type="button" onClick={() => setSelectedGuestId(null)} className="text-neutral-400 hover:text-neutral-700 shrink-0"><X className="h-4 w-4" /></button>
                </div>
                <div>
                  <p className="block text-neutral-400 mb-1">Icono en el plano</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`guest-gender-${selectedGuest.id}`}
                        className="border-neutral-300 text-neutral-900"
                        checked={
                          selectedGuest.seating_ceremony_side !== "novio" &&
                          selectedGuest.seating_ceremony_side !== "novia" &&
                          selectedGuest.gender === "male"
                        }
                        onChange={() => {
                          const patch = { gender: "male" as GuestGender, seating_ceremony_side: null };
                          setLocalGuestPatch((p) => ({ ...p, [selectedGuest.id]: { ...p[selectedGuest.id], ...patch } }));
                          startTransition(async () => {
                            const res = await patchGuestInlineAction(selectedGuest.id, patch);
                            if ("error" in res) {
                              setLocalGuestPatch((p) => { const n = { ...p }; delete n[selectedGuest.id]; return n; });
                              toast.error(res.error);
                            } else void router.refresh();
                          });
                        }}
                      />
                      <span>Hombre</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`guest-gender-${selectedGuest.id}`}
                        className="border-neutral-300 text-neutral-900"
                        checked={
                          selectedGuest.seating_ceremony_side !== "novio" &&
                          selectedGuest.seating_ceremony_side !== "novia" &&
                          selectedGuest.gender === "female"
                        }
                        onChange={() => {
                          const patch = { gender: "female" as GuestGender, seating_ceremony_side: null };
                          setLocalGuestPatch((p) => ({ ...p, [selectedGuest.id]: { ...p[selectedGuest.id], ...patch } }));
                          startTransition(async () => {
                            const res = await patchGuestInlineAction(selectedGuest.id, patch);
                            if ("error" in res) {
                              setLocalGuestPatch((p) => { const n = { ...p }; delete n[selectedGuest.id]; return n; });
                              toast.error(res.error);
                            } else void router.refresh();
                          });
                        }}
                      />
                      <span>Mujer</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`guest-gender-${selectedGuest.id}`}
                        className="border-neutral-300 text-neutral-900"
                        checked={selectedGuest.seating_ceremony_side === "novio"}
                        onChange={() => {
                          const patch = { seating_ceremony_side: "novio" as GuestSide };
                          setLocalGuestPatch((p) => ({ ...p, [selectedGuest.id]: { ...p[selectedGuest.id], ...patch } }));
                          startTransition(async () => {
                            const res = await patchGuestInlineAction(selectedGuest.id, patch);
                            if ("error" in res) {
                              setLocalGuestPatch((p) => { const n = { ...p }; delete n[selectedGuest.id]; return n; });
                              toast.error(res.error);
                            } else void router.refresh();
                          });
                        }}
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/seating-side-groom.png"
                        alt=""
                        width={20}
                        height={20}
                        className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
                      />
                      <span>Novio</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name={`guest-gender-${selectedGuest.id}`}
                        className="border-neutral-300 text-neutral-900"
                        checked={selectedGuest.seating_ceremony_side === "novia"}
                        onChange={() => {
                          const patch = { seating_ceremony_side: "novia" as GuestSide };
                          setLocalGuestPatch((p) => ({ ...p, [selectedGuest.id]: { ...p[selectedGuest.id], ...patch } }));
                          startTransition(async () => {
                            const res = await patchGuestInlineAction(selectedGuest.id, patch);
                            if ("error" in res) {
                              setLocalGuestPatch((p) => { const n = { ...p }; delete n[selectedGuest.id]; return n; });
                              toast.error(res.error);
                            } else void router.refresh();
                          });
                        }}
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/seating-side-bride.png"
                        alt=""
                        width={20}
                        height={20}
                        className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
                      />
                      <span>Novia</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    className="mt-1 w-full rounded border border-dashed border-neutral-200 bg-neutral-50 py-1.5 text-[11px] font-medium text-neutral-600 hover:border-neutral-300 hover:bg-neutral-100 disabled:opacity-40"
                    onClick={() => {
                      const patch = { gender: "unspecified" as GuestGender, seating_ceremony_side: null };
                      setLocalGuestPatch((p) => ({ ...p, [selectedGuest.id]: { ...p[selectedGuest.id], ...patch } }));
                      startTransition(async () => {
                        const res = await patchGuestInlineAction(selectedGuest.id, patch);
                        if ("error" in res) {
                          setLocalGuestPatch((p) => { const n = { ...p }; delete n[selectedGuest.id]; return n; });
                          toast.error(res.error);
                        } else void router.refresh();
                      });
                    }}
                  >
                    Quitar icono del plano
                  </button>
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Estilo icono (opcional)</label>
                  <input
                    className="w-full border border-neutral-200 rounded px-2 py-1"
                    defaultValue={selectedGuest.avatar_style ?? ""}
                    key={`${selectedGuest.id}-style`}
                    onBlur={(e) => {
                      startTransition(async () => {
                        const res = await patchGuestInlineAction(selectedGuest.id, {
                          avatar_style: e.target.value.trim() || null,
                        });
                        if ("error" in res) toast.error(res.error);
                        else router.refresh();
                      });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Restricciones alimenticias</label>
                  <textarea
                    rows={2}
                    className="w-full border border-neutral-200 rounded px-2 py-1"
                    defaultValue={selectedGuest.dietary_notes ?? ""}
                    key={`${selectedGuest.id}-diet`}
                    onBlur={(e) => {
                      startTransition(async () => {
                        const res = await patchGuestInlineAction(selectedGuest.id, {
                          dietary_notes: e.target.value.trim() || null,
                        });
                        if ("error" in res) toast.error(res.error);
                        else router.refresh();
                      });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Mover asiento de mesa</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={selectedGuestTable?.max_seats ?? 99}
                      className="flex-1 border border-neutral-200 rounded px-2 py-1"
                      value={guestMoveSeat}
                      onChange={(e) => setGuestMoveSeat(e.target.value)}
                      placeholder={`1–${selectedGuestTable?.max_seats ?? "?"}`}
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      className="shrink-0 rounded border border-neutral-900 bg-neutral-900 px-2 py-1 text-white hover:bg-neutral-800 disabled:opacity-40"
                      onClick={() => {
                        const n = parseInt(guestMoveSeat, 10);
                        if (!selectedGuest || Number.isNaN(n)) return;
                        startTransition(async () => {
                          const res = await moveGuestSeatBlockAction(selectedGuest.id, n, seatEventId);
                          if ("error" in res) toast.error(res.error);
                          else if (res.success) {
                            setAssignments((prev) =>
                              prev.map((a) =>
                                a.guest_id === selectedGuest.id
                                  ? { ...a, seat_number: res.seat_number ?? n }
                                  : a
                              )
                            );
                            setGuestMoveSeat("");
                            toast.success("Asiento de mesa actualizado.");
                          }
                        });
                      }}
                    >
                      Mover
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => void handleRemoveGuest(selectedGuest.id)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-700 text-xs rounded-lg hover:bg-red-50 disabled:opacity-40"
                >
                  <UserMinus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Volver al roster (sin mesa)
                </button>
              </div>
          ) : selectedTable ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-neutral-900 text-sm truncate">
                  {selectedTable.table_number ? `#${selectedTable.table_number} ` : ""}{selectedTable.name}
                </p>
                <button type="button" onClick={() => { setSelectedId(null); setSelectedGuestId(null); }} className="text-neutral-400 hover:text-neutral-700 shrink-0"><X className="h-4 w-4" /></button>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <label className="block text-neutral-400 mb-1">Nombre</label>
                  <input
                    type="text"
                    value={selectedTable.name}
                    onChange={(e) =>
                      setTables((p) => p.map((t) => (t.id === selectedTable.id ? { ...t, name: e.target.value } : t)))
                    }
                    onBlur={(e) => {
                      const name = e.target.value.trim();
                      if (name.length < 1) return;
                      startTransition(async () => {
                        await updateTableAction(selectedTable.id, { name });
                      });
                    }}
                    className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                {selectedTable.element_type === "table" && (
                  <div>
                    <label className="block text-neutral-400 mb-1">Número de mesa</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="—"
                      value={selectedTable.table_number ?? ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTables((p) =>
                          p.map((t) =>
                            t.id === selectedTable.id
                              ? { ...t, table_number: v === "" ? null : Math.max(0, parseInt(v, 10) || 0) }
                              : t
                          )
                        );
                      }}
                      onBlur={(e) => {
                        const v = e.target.value;
                        const table_number =
                          v === "" ? null : Math.max(0, parseInt(v, 10) || 0);
                        startTransition(async () => {
                          await updateTableAction(selectedTable.id, { table_number });
                        });
                      }}
                      className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                    />
                  </div>
                )}
              </div>

              {/* Transform controls */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-neutral-400 mb-1">Ancho (px)</label>
                  <input type="number" min={MIN_SIZE} value={Math.round(selectedTable.width)}
                    onChange={(e) => {
                      const w = Math.max(MIN_SIZE, parseInt(e.target.value) || MIN_SIZE);
                      setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, width: w } : t));
                    }}
                    onBlur={(e) => {
                      const w = Math.max(MIN_SIZE, parseInt(e.target.value, 10) || MIN_SIZE);
                      startTransition(async () => {
                        await updateTableAction(selectedTable.id, { width: w });
                      });
                    }}
                    className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Alto (px)</label>
                  <input type="number" min={MIN_SIZE} value={Math.round(selectedTable.height)}
                    onChange={(e) => {
                      const h = Math.max(MIN_SIZE, parseInt(e.target.value) || MIN_SIZE);
                      setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, height: h } : t));
                    }}
                    onBlur={(e) => {
                      const h = Math.max(MIN_SIZE, parseInt(e.target.value, 10) || MIN_SIZE);
                      startTransition(async () => {
                        await updateTableAction(selectedTable.id, { height: h });
                      });
                    }}
                    className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">X (px)</label>
                  <input type="number" min={0} value={Math.round(selectedTable.x_position)}
                    onChange={(e) => {
                      const x = Math.max(0, parseInt(e.target.value) || 0);
                      setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, x_position: x } : t));
                    }}
                    onBlur={(e) => {
                      const x = Math.max(0, parseInt(e.target.value, 10) || 0);
                      startTransition(async () => {
                        await updateTableAction(selectedTable.id, { x_position: x });
                      });
                    }}
                    className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">Y (px)</label>
                  <input type="number" min={0} value={Math.round(selectedTable.y_position)}
                    onChange={(e) => {
                      const y = Math.max(0, parseInt(e.target.value) || 0);
                      setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, y_position: y } : t));
                    }}
                    onBlur={(e) => {
                      const y = Math.max(0, parseInt(e.target.value, 10) || 0);
                      startTransition(async () => {
                        await updateTableAction(selectedTable.id, { y_position: y });
                      });
                    }}
                    className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                  />
                </div>
                {selectedTable.element_type === "table" && (
                  <div className="col-span-2">
                    <label className="block text-neutral-400 mb-1">Capacidad (asientos)</label>
                    <input
                      type="number"
                      min={Math.max(1, selectedOccupied)}
                      max={MAX_SEATS_CAP}
                      value={selectedTable.max_seats}
                      onChange={(e) => {
                        const raw = parseInt(e.target.value, 10);
                        const n = Number.isNaN(raw)
                          ? Math.max(1, selectedOccupied)
                          : Math.min(MAX_SEATS_CAP, Math.max(Math.max(1, selectedOccupied), raw));
                        setTables((p) => p.map((t) => (t.id === selectedTable.id ? { ...t, max_seats: n } : t)));
                      }}
                      onBlur={(e) => {
                        const raw = parseInt(e.target.value, 10);
                        const max_seats = Number.isNaN(raw)
                          ? Math.max(1, selectedOccupied)
                          : Math.min(
                              MAX_SEATS_CAP,
                              Math.max(Math.max(1, selectedOccupied), raw)
                            );
                        startTransition(async () => {
                          await updateTableAction(selectedTable.id, { max_seats });
                        });
                      }}
                      className="w-full border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
                    />
                    <p className="text-[10px] text-neutral-400 mt-0.5">Mínimo = asientos ya asignados ({selectedOccupied}).</p>
                  </div>
                )}
                <div className="col-span-2">
                  <label className="block text-neutral-400 mb-1">Rotación (°)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="range" min={-180} max={180} value={Math.round(selectedTable.rotation)}
                      onChange={(e) => {
                        const rot = parseInt(e.target.value, 10);
                        setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, rotation: rot } : t));
                      }}
                      onMouseUp={() => startTransition(async () => { await updateTableAction(selectedTable.id, { rotation: Math.round(selectedTable.rotation) }); })}
                      className="flex-1 min-w-[80px] accent-blue-500"
                    />
                    <input
                      type="number"
                      min={-180}
                      max={180}
                      value={Math.round(selectedTable.rotation)}
                      onChange={(e) => {
                        let rot = parseInt(e.target.value, 10);
                        if (Number.isNaN(rot)) rot = 0;
                        rot = Math.min(180, Math.max(-180, rot));
                        setTables((p) => p.map((t) => (t.id === selectedTable.id ? { ...t, rotation: rot } : t)));
                      }}
                      onBlur={(e) => {
                        let rot = parseInt(e.target.value, 10);
                        if (Number.isNaN(rot)) rot = 0;
                        rot = Math.min(180, Math.max(-180, rot));
                        startTransition(async () => {
                          await updateTableAction(selectedTable.id, { rotation: rot });
                        });
                      }}
                      className="w-14 border border-neutral-200 rounded px-1 py-0.5 text-center font-mono text-neutral-700"
                    />
                    <button type="button" title="Reset rotación" onClick={() => {
                      setTables((p) => p.map((t) => t.id === selectedTable.id ? { ...t, rotation: 0 } : t));
                      startTransition(async () => { await updateTableAction(selectedTable.id, { rotation: 0 }); });
                    }} className="text-neutral-400 hover:text-neutral-700 shrink-0">
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 text-xs">
                <span className="px-2 py-0.5 bg-neutral-100 rounded-full capitalize">{selectedTable.element_type}</span>
                <span className="px-2 py-0.5 bg-neutral-100 rounded-full">{selectedTable.shape === "round" ? "Redonda" : "Rect."}</span>
                {selectedTable.element_type === "table" && (
                  <span className="px-2 py-0.5 bg-neutral-100 rounded-full">
                    {selectedOccupied}/{selectedTable.max_seats} asientos · {selectedGuests.length}{" "}
                    {selectedGuests.length === 1 ? "invitado" : "invitados"}
                  </span>
                )}
              </div>

              {selectedOccupied > selectedTable.max_seats && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded px-2 py-1">Sobrecupo: revisa capacidad o asignaciones.</p>
              )}

              {selectedTable.element_type === "table" && (
                <div className="space-y-2 rounded-lg border border-neutral-100 bg-neutral-50/80 p-2 text-xs">
                  <button
                    type="button"
                    disabled={isPending}
                    className="w-full rounded border border-neutral-200 bg-white py-1.5 font-medium text-neutral-800 hover:border-neutral-400 disabled:opacity-40"
                    onClick={() => {
                      startTransition(async () => {
                        const res = await autoArrangeSeatsAction(selectedTable.id);
                        if ("error" in res) toast.error(res.error);
                        else if (res.success && res.updates) {
                          setAssignments((prev) => {
                            const next = [...prev];
                            for (const u of res.updates!) {
                              const i = next.findIndex((a) => a.guest_id === u.guest_id);
                              if (i >= 0) next[i] = { ...next[i], seat_number: u.seat_number };
                            }
                            return next;
                          });
                          toast.success("Asientos auto-distribuidos.");
                        }
                      });
                    }}
                  >
                    Auto-distribuir asientos
                  </button>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!(selectedTable.seating_canvas_prefs as SeatingCanvasPrefs | undefined)?.compact}
                      onChange={(e) => {
                        const cur = (selectedTable.seating_canvas_prefs ?? {}) as Record<string, unknown>;
                        const next = { ...cur, compact: e.target.checked };
                        setTables((p) =>
                          p.map((t) => (t.id === selectedTable.id ? { ...t, seating_canvas_prefs: next } : t))
                        );
                        startTransition(async () => {
                          await updateTableAction(selectedTable.id, { seating_canvas_prefs: next });
                        });
                      }}
                    />
                    Modo compacto
                  </label>
                  <div>
                    <label className="block text-neutral-400 mb-1">
                      Escala asientos (
                      {(
                        (selectedTable.seating_canvas_prefs as { spacing?: number } | undefined)?.spacing ?? 1
                      ).toFixed(2)}
                      ×)
                    </label>
                    <input
                      type="range"
                      min={0.7}
                      max={1.3}
                      step={0.05}
                      value={(selectedTable.seating_canvas_prefs as { spacing?: number } | undefined)?.spacing ?? 1}
                      onChange={(e) => {
                        const spacing = parseFloat(e.target.value);
                        const cur = (selectedTable.seating_canvas_prefs ?? {}) as Record<string, unknown>;
                        const next = { ...cur, spacing };
                        setTables((p) =>
                          p.map((t) => (t.id === selectedTable.id ? { ...t, seating_canvas_prefs: next } : t))
                        );
                      }}
                      onMouseUp={(e) => {
                        const spacing = parseFloat((e.target as HTMLInputElement).value);
                        const base = (selectedTable.seating_canvas_prefs ?? {}) as Record<string, unknown>;
                        startTransition(async () => {
                          await updateTableAction(selectedTable.id, {
                            seating_canvas_prefs: { ...base, spacing },
                          });
                        });
                      }}
                      className="w-full accent-neutral-900"
                    />
                  </div>
                </div>
              )}

              {selectedTable.element_type === "table" && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Invitados ({selectedGuests.length} · {selectedOccupied} asientos)
                  </p>
                  {selectedGuests.length === 0 ? (
                    <p className="text-xs text-neutral-300 italic">Arrastra invitados aquí</p>
                  ) : (
                    selectedGuests.map((g) => (
                      <div
                        key={g.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedGuestId(g.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedGuestId(g.id);
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-neutral-50 px-2 py-1.5 text-xs outline-none hover:bg-neutral-100 focus-visible:ring-1 focus-visible:ring-blue-400"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-neutral-800 truncate">{g.name}</p>
                          <p className="text-neutral-400 capitalize">{g.side ?? "—"} · {guestSeats(g)} asientos</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveGuest(g.id);
                          }}
                          disabled={isPending}
                          className="p-1 hover:bg-red-50 rounded text-red-400 disabled:opacity-40 shrink-0"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              <button onClick={() => handleDeleteTable(selectedTable.id)} disabled={isPending}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 text-xs rounded-lg hover:bg-red-50 disabled:opacity-40">
                <Trash2 className="h-3.5 w-3.5" /> Eliminar
              </button>
              </div>
          ) : null}
              </div>
              <ResizeDivider orientation="horizontal" onResizeStart={beginDetailHeightResize} />
            </>
          )}

          {/* Guest list */}
          <div className="flex-1 flex flex-col overflow-hidden p-4 gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                Sin mesa ({guests.filter((g) => !assignedIds.has(g.id)).length})
              </p>
              <select value={guestSideFilter} onChange={(e) => setGuestSideFilter(e.target.value as typeof guestSideFilter)}
                className="text-xs border border-neutral-200 rounded px-1.5 py-0.5 focus:outline-none">
                <option value="all">Todos</option>
                <option value="novio">Novio</option>
                <option value="novia">Novia</option>
              </select>
            </div>

            <input type="search" placeholder="Buscar invitado..." value={guestFilter}
              onChange={(e) => setGuestFilter(e.target.value)}
              className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-neutral-400" />

            <div className="flex gap-1 text-[10px] flex-wrap">
              {(["family", "side", "none"] as const).map((g) => (
                <button key={g} onClick={() => setGroupBy(g)}
                  className={`px-2 py-0.5 rounded-full border transition-colors ${
                    groupBy === g ? "bg-neutral-900 text-white border-neutral-900" : "border-neutral-200 text-neutral-500 hover:border-neutral-400"
                  }`}>
                  {g === "family" ? "Familia" : g === "side" ? "Lado" : "Todos"}
                </button>
              ))}
              <button
                onClick={() => setShowOnlyUngrouped((v) => !v)}
                className={`px-2 py-0.5 rounded-full border transition-colors ${
                  showOnlyUngrouped ? "bg-neutral-900 text-white border-neutral-900" : "border-neutral-200 text-neutral-500 hover:border-neutral-400"
                }`}
              >
                Sin grupo
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 min-h-0">
              {unassigned.length === 0 && guests.filter((g) => !assignedIds.has(g.id)).length === 0 ? (
                <p className="text-xs text-neutral-300 italic py-6 text-center">Todos los invitados tienen mesa.</p>
              ) : unassigned.length === 0 ? (
                <p className="text-xs text-neutral-400 italic py-4 text-center">Sin resultados para "{guestFilter}"</p>
              ) : (
                groups.map(({ label, guests: groupGuests }) => (
                  <GuestGroup key={label} label={label} guests={groupGuests} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <DragOverlay>
        {activeGuest && (
          <div className="bg-white border-2 border-amber-400 rounded-lg px-3 py-2 shadow-xl text-xs font-medium text-neutral-800 whitespace-nowrap">
            {activeGuest.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
