"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import type { TableShape, CanvasElementType } from "@/types/database";
import {
  countGuestSeats,
  findFirstAvailableSeatBlock,
  moveGuestSeatBlock,
  sumGuestSeatsOnTable,
  type GuestSeatInput,
  type TableAssignmentInput,
} from "@/modules/admin/components/seating/seat-assignment-engine";
import { resolveSeatingEventId } from "@/lib/wedding-events/resolve-seating-event";

const ELEMENT_TYPES = [
  "table",
  "stage",
  "altar",
  "dance_floor",
  "bar",
  "stairs",
  "wall",
  "column",
  "space",
] as const;

const tableSchema = z.object({
  name: z.string().min(1),
  table_number: z.coerce.number().int().optional().nullable(),
  shape: z.enum(["round", "rectangle"]),
  max_seats: z.coerce.number().int().min(0).max(500),
  x_position: z.coerce.number().default(100),
  y_position: z.coerce.number().default(100),
  width: z.coerce.number().default(120),
  height: z.coerce.number().default(120),
  color: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type SeatingActionResult =
  | {
      success: true;
      seat_number?: number | null;
      table_id?: string;
      updates?: { guest_id: string; seat_number: number }[];
    }
  | { error: string };

export async function createTableAction(
  formData: FormData,
  elementType: CanvasElementType = "table"
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();

  const parsed = tableSchema.safeParse({
    name: formData.get("name"),
    table_number: formData.get("table_number") || null,
    shape: formData.get("shape") ?? "rectangle",
    max_seats: formData.get("max_seats") ?? 0,
    x_position: formData.get("x_position") ?? 100,
    y_position: formData.get("y_position") ?? 100,
    width: formData.get("width") ?? 120,
    height: formData.get("height") ?? 120,
    color: formData.get("color") || null,
    notes: formData.get("notes") || null,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const safeType: CanvasElementType = ELEMENT_TYPES.includes(elementType as typeof ELEMENT_TYPES[number])
    ? elementType
    : "table";

  const { error } = await adminClient.from("wedding_tables").insert({
    ...parsed.data,
    shape: parsed.data.shape as TableShape,
    element_type: safeType,
    wedding_event_id: await resolveSeatingEventId(
      typeof formData.get("wedding_event_id") === "string"
        ? (formData.get("wedding_event_id") as string)
        : null
    ),
  });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "create_table",
    entity: "wedding_tables",
    metadata: { name: parsed.data.name },
  });

  revalidatePath("/admin/seating");
  return { success: true };
}

export async function updateTableAction(
  tableId: string,
  data: Partial<{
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
    seating_canvas_prefs: Record<string, unknown> | null;
  }>
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("wedding_tables")
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq("id", tableId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_table",
    entity: "wedding_tables",
    entityId: tableId,
    metadata: data as Record<string, unknown>,
  });

  revalidatePath("/admin/seating");
  return { success: true };
}

export async function deleteTableAction(
  tableId: string
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("wedding_tables")
    .delete()
    .eq("id", tableId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_table",
    entity: "wedding_tables",
    entityId: tableId,
  });

  revalidatePath("/admin/seating");
  return { success: true };
}

async function loadGuestsForSeating(guestIds: string[]): Promise<GuestSeatInput[]> {
  if (guestIds.length === 0) return [];
  const { data } = await adminClient
    .from("guests")
    .select("id, invitation_status, max_attendees, number_of_attendees")
    .in("id", guestIds);
  return (data ?? []) as GuestSeatInput[];
}

function scheduleSeatingInvalidate(actorId: string, audit: { action: string; entity: string; entityId?: string; metadata?: Record<string, unknown> }) {
  after(async () => {
    await writeAuditLog({ actorId, ...audit });
    revalidatePath("/admin/seating");
  });
}

export async function assignGuestAction(
  tableId: string,
  guestId: string,
  options?: { targetSeatNumber?: number | null; weddingEventId?: string | null }
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();
  const weddingEventId = await resolveSeatingEventId(options?.weddingEventId);

  const [{ data: tableRow, error: tableErr }, { data: rows, error: rowsErr }] = await Promise.all([
    adminClient.from("wedding_tables").select("max_seats, name").eq("id", tableId).single(),
    adminClient.from("table_assignments").select("guest_id, seat_number, table_id").eq("table_id", tableId),
  ]);

  if (tableErr || !tableRow) return { error: "Mesa no encontrada." };
  if (rowsErr) return { error: rowsErr.message };

  const guestIds = [...new Set([...(rows ?? []).map((r) => r.guest_id), guestId])];
  const guests = await loadGuestsForSeating(guestIds);

  const guestSeatInput = guests.find((g) => g.id === guestId);
  if (!guestSeatInput) return { error: "Invitado no encontrado." };

  const newSeats = countGuestSeats(guestSeatInput);

  const currentOnTable = sumGuestSeatsOnTable(
    (rows ?? []).map((r) => ({ guest_id: r.guest_id, seat_number: r.seat_number })),
    guests,
    guestId
  );

  if (currentOnTable + newSeats > tableRow.max_seats) {
    return {
      error: `Mesa "${tableRow.name}" excedería capacidad (${currentOnTable + newSeats}/${tableRow.max_seats} asientos).`,
    };
  }

  const tableAssignments: TableAssignmentInput[] = (rows ?? []).map((r) => ({
    guest_id: r.guest_id,
    seat_number: r.seat_number,
  }));

  let principal: number | null =
    options?.targetSeatNumber != null && options.targetSeatNumber >= 1
      ? Math.floor(options.targetSeatNumber)
      : null;

  if (principal != null) {
    const place = moveGuestSeatBlock(guestId, principal, tableAssignments, guests, tableRow.max_seats);
    if (!place.ok) return { error: place.reason };
  } else {
    principal = findFirstAvailableSeatBlock(guestId, tableAssignments, guests, tableRow.max_seats);
    if (principal == null) {
      return { error: `No hay bloque de ${newSeats} asientos libre en "${tableRow.name}".` };
    }
  }

  const { error } = await adminClient
    .from("table_assignments")
    .upsert(
      {
        table_id: tableId,
        guest_id: guestId,
        seat_number: principal,
        assigned_by: actor.id,
        wedding_event_id: weddingEventId,
      },
      { onConflict: "guest_id,wedding_event_id" }
    );

  if (error) return { error: error.message };

  scheduleSeatingInvalidate(actor.id, {
    action: "assign_guest_to_table",
    entity: "table_assignments",
    metadata: { tableId, guestId, seat_number: principal },
  });

  return { success: true, seat_number: principal, table_id: tableId };
}

export async function moveGuestSeatBlockAction(
  guestId: string,
  targetSeatNumber: number,
  weddingEventId?: string | null
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();
  const eventId = await resolveSeatingEventId(weddingEventId);

  let rowQuery = adminClient
    .from("table_assignments")
    .select("table_id, seat_number")
    .eq("guest_id", guestId);

  if (eventId) rowQuery = rowQuery.eq("wedding_event_id", eventId);

  const { data: row } = await rowQuery.maybeSingle();

  if (!row?.table_id) return { error: "El invitado no tiene mesa asignada." };

  const tableId = row.table_id;

  const [{ data: tableRow, error: tableErr }, { data: rows, error: rowsErr }] = await Promise.all([
    adminClient.from("wedding_tables").select("max_seats, name").eq("id", tableId).single(),
    adminClient.from("table_assignments").select("guest_id, seat_number").eq("table_id", tableId),
  ]);

  if (tableErr || !tableRow) return { error: "Mesa no encontrada." };
  if (rowsErr) return { error: rowsErr.message };

  const guestIds = [...new Set((rows ?? []).map((r) => r.guest_id))];
  const guests = await loadGuestsForSeating(guestIds);
  const tableAssignments: TableAssignmentInput[] = (rows ?? []).map((r) => ({
    guest_id: r.guest_id,
    seat_number: r.seat_number,
  }));

  const move = moveGuestSeatBlock(guestId, targetSeatNumber, tableAssignments, guests, tableRow.max_seats);
  if (!move.ok) return { error: move.reason };

  const { error } = await adminClient
    .from("table_assignments")
    .update({ seat_number: move.principal })
    .eq("guest_id", guestId);

  if (error) return { error: error.message };

  scheduleSeatingInvalidate(actor.id, {
    action: "move_guest_seat_block",
    entity: "table_assignments",
    metadata: { guestId, tableId, seat_number: move.principal },
  });

  return { success: true, seat_number: move.principal, table_id: tableId };
}

/** Pack guests left-to-right in seat order 1..max using first available block per guest (stable order). */
export async function autoArrangeSeatsAction(tableId: string): Promise<SeatingActionResult> {
  const actor = await requireAdmin();

  const [{ data: tableRow, error: tableErr }, { data: rows, error: rowsErr }] = await Promise.all([
    adminClient.from("wedding_tables").select("max_seats").eq("id", tableId).single(),
    adminClient
      .from("table_assignments")
      .select("guest_id, seat_number")
      .eq("table_id", tableId)
      .order("seat_number", { ascending: true, nullsFirst: true }),
  ]);

  if (tableErr || !tableRow) return { error: "Mesa no encontrada." };
  if (rowsErr) return { error: rowsErr.message };

  if (!rows?.length) return { success: true };

  const guestIds = rows.map((r) => r.guest_id);

  const [{ data: guestsData, error: guestsErr }, { data: nameRows, error: nameErr }] = await Promise.all([
    adminClient.from("guests").select("id, invitation_status, max_attendees, number_of_attendees").in("id", guestIds),
    adminClient.from("guests").select("id, name").in("id", guestIds),
  ]);
  if (guestsErr) return { error: guestsErr.message };
  if (nameErr) return { error: nameErr.message };

  const guests = (guestsData ?? []) as GuestSeatInput[];
  const nameById = new Map((nameRows ?? []).map((r) => [r.id, r.name ?? ""]));

  const sorted = [...rows].sort((a, b) => {
    const na = nameById.get(a.guest_id) ?? "";
    const nb = nameById.get(b.guest_id) ?? "";
    const cmp = na.localeCompare(nb, "es");
    if (cmp !== 0) return cmp;
    return a.guest_id.localeCompare(b.guest_id);
  });

  let working: TableAssignmentInput[] = sorted.map((r) => ({
    guest_id: r.guest_id,
    seat_number: null,
  }));

  const updates: { guest_id: string; seat_number: number }[] = [];

  for (const r of sorted) {
    const gid = r.guest_id;
    const principal = findFirstAvailableSeatBlock(gid, working, guests, tableRow.max_seats);
    if (principal == null) {
      return { error: "No hay espacio suficiente para auto-distribuir todos los grupos." };
    }
    updates.push({ guest_id: gid, seat_number: principal });
    working = working.map((w) => (w.guest_id === gid ? { ...w, seat_number: principal } : w));
  }

  /** Evita violar UNIQUE(table_id, seat_number) al reordenar: los viejos asientos siguen en BD hasta el último UPDATE. */
  const { error: clearErr } = await adminClient
    .from("table_assignments")
    .update({ seat_number: null })
    .eq("table_id", tableId);
  if (clearErr) return { error: clearErr.message };

  const applyResults = await Promise.all(
    updates.map((u) =>
      adminClient
        .from("table_assignments")
        .update({ seat_number: u.seat_number })
        .eq("guest_id", u.guest_id)
        .eq("table_id", tableId)
    )
  );
  for (const r of applyResults) {
    if (r.error) return { error: r.error.message };
  }

  scheduleSeatingInvalidate(actor.id, {
    action: "auto_arrange_seats",
    entity: "table_assignments",
    metadata: { tableId },
  });

  return {
    success: true,
    updates: updates.map((u) => ({ guest_id: u.guest_id, seat_number: u.seat_number })),
  };
}

export async function removeGuestFromTableAction(
  guestId: string,
  weddingEventId?: string | null
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();
  const eventId = await resolveSeatingEventId(weddingEventId);

  let q = adminClient.from("table_assignments").delete().eq("guest_id", guestId);
  if (eventId) q = q.eq("wedding_event_id", eventId);

  const { error } = await q;

  if (error) return { error: error.message };

  scheduleSeatingInvalidate(actor.id, {
    action: "remove_guest_from_table",
    entity: "table_assignments",
    metadata: { guestId },
  });

  return { success: true };
}

/** Elimina todas las filas de `table_assignments` (todos los invitados quedan sin mesa). */
export async function removeAllGuestsFromAllTablesAction(
  weddingEventId?: string | null
): Promise<SeatingActionResult> {
  const actor = await requireAdmin();
  const eventId = await resolveSeatingEventId(weddingEventId);

  let q = adminClient.from("table_assignments").delete().gte("created_at", "1970-01-01T00:00:00Z");
  if (eventId) q = q.eq("wedding_event_id", eventId);

  const { error } = await q;

  if (error) return { error: error.message };

  scheduleSeatingInvalidate(actor.id, {
    action: "remove_all_guests_from_tables",
    entity: "table_assignments",
    metadata: { scope: "all" },
  });

  return { success: true };
}
