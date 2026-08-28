"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import type { GuestSide } from "@/types/database";
import { seedPrimaryParticipationForGuests, seedImportParticipationForGuests } from "@/lib/wedding-events/seed-participation";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";

export type ImportRow = {
  nombre: string;
  telefono?: string;
  email?: string;
  lado?: string;
  tipo_invitacion?: string;
  max_acompanantes?: number;
  notas?: string;
};

export type ImportRowResult = ImportRow & {
  rowIndex: number;
  errors: string[];
  isDuplicate: boolean;
};

export type ImportPreviewResult = {
  rows: ImportRowResult[];
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  brideCount: number;
  groomCount: number;
};

const VALID_SIDES = ["novio", "novia"];

function normalizeSide(lado?: string): GuestSide | null {
  const side = lado?.toLowerCase().trim();
  if (side && VALID_SIDES.includes(side)) return side as GuestSide;
  return null;
}

export async function validateImportRows(
  rows: ImportRow[]
): Promise<ImportPreviewResult> {
  // Fetch existing guest names for duplicate detection
  const { data: existingGuests } = await adminClient
    .from("guests")
    .select("name, phone")
    .is("deleted_at", null);

  const existingNames = new Set(
    (existingGuests ?? []).map((g) => g.name?.toLowerCase().trim())
  );
  const existingPhones = new Set(
    (existingGuests ?? [])
      .map((g) => g.phone?.replace(/\s+/g, ""))
      .filter(Boolean)
  );

  const results: ImportRowResult[] = rows.map((row, i) => {
    const errors: string[] = [];
    const name = row.nombre?.toString().trim();
    const phone = row.telefono?.toString().trim();

    if (!name) errors.push("nombre es requerido");

    const isDuplicate =
      (!!name && existingNames.has(name.toLowerCase())) ||
      (!!phone && existingPhones.has(phone.replace(/\s+/g, "")));

    return { ...row, rowIndex: i + 2, errors, isDuplicate };
  });

  const valid = results.filter((r) => r.errors.length === 0 && !r.isDuplicate);
  const invalid = results.filter((r) => r.errors.length > 0);
  const duplicates = results.filter((r) => r.isDuplicate && r.errors.length === 0);

  return {
    rows: results,
    totalRows: results.length,
    validRows: valid.length,
    invalidRows: invalid.length,
    duplicateRows: duplicates.length,
    brideCount: results.filter(
      (r) => r.lado?.toLowerCase() === "novia" && r.errors.length === 0
    ).length,
    groomCount: results.filter(
      (r) => r.lado?.toLowerCase() === "novio" && r.errors.length === 0
    ).length,
  };
}

export async function importGuestsAction(
  filename: string,
  rows: ImportRow[],
  targetEventId?: string
): Promise<{ success: true; batchId: string; imported: number } | { error: string }> {
  const actor = await requireAdmin();

  if (isMultiEventWeddingEnabled() && targetEventId) {
    const events = await getWeddingEventsAdmin();
    if (!events.some((e) => e.id === targetEventId && e.is_active)) {
      return { error: "El evento seleccionado no es válido." };
    }
  }

  // Fetch invitation_types lookup
  const { data: invTypes } = await adminClient
    .from("invitation_types")
    .select("id, slug");

  const typeMap = Object.fromEntries(
    (invTypes ?? []).map((t) => [t.slug, t.id])
  );

  // Filter valid rows only
  const preview = await validateImportRows(rows);
  const validRows = preview.rows.filter(
    (r) => r.errors.length === 0 && !r.isDuplicate
  );

  if (validRows.length === 0) {
    return { error: "No hay filas válidas para importar." };
  }

  // Create batch record
  const { data: batch, error: batchError } = await adminClient
    .from("guest_import_batches")
    .insert({
      filename,
      total_rows: preview.totalRows,
      valid_rows: preview.validRows,
      invalid_rows: preview.invalidRows,
      duplicate_rows: preview.duplicateRows,
      bride_side_count: preview.brideCount,
      groom_side_count: preview.groomCount,
      created_by: actor.id,
      target_wedding_event_id:
        isMultiEventWeddingEnabled() && targetEventId ? targetEventId : null,
    })
    .select("id")
    .single();

  if (batchError || !batch) {
    return { error: batchError?.message ?? "Error creando batch." };
  }

  // Insert guests as pending_approval (no auth user yet)
  const guestInserts = validRows.map((row) => ({
    name: row.nombre.trim(),
    phone: row.telefono?.trim() ?? null,
    email: row.email?.trim() || null,
    side: normalizeSide(row.lado),
    invitation_type_id: row.tipo_invitacion
      ? typeMap[row.tipo_invitacion.toLowerCase().trim()] ?? null
      : null,
    max_attendees: Number(row.max_acompanantes) || 1,
    import_notes: row.notas?.trim() ?? null,
    import_batch_id: batch.id,
    approval_status: "pending" as const,
    raw_import_data: row as unknown as Record<string, unknown>,
    profile_id: null,
    active: false,
  }));

  const { data: insertedGuests, error: insertError } = await adminClient
    .from("guests")
    .insert(guestInserts)
    .select("id, max_attendees");

  if (insertError) {
    return { error: insertError.message };
  }

  if (isMultiEventWeddingEnabled() && targetEventId) {
    await seedImportParticipationForGuests(insertedGuests ?? [], targetEventId);
  } else {
    await seedPrimaryParticipationForGuests(insertedGuests ?? []);
  }

  // Store invalid row errors
  const errorInserts = preview.rows
    .filter((r) => r.errors.length > 0)
    .flatMap((r) =>
      r.errors.map((msg) => ({
        batch_id: batch.id,
        row_number: r.rowIndex,
        message: msg,
        raw_data: r as unknown as Record<string, unknown>,
      }))
    );

  if (errorInserts.length > 0) {
    await adminClient.from("guest_import_errors").insert(errorInserts);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "import_guests",
    entity: "guest_import_batches",
    entityId: batch.id,
    metadata: {
      filename,
      total: preview.totalRows,
      imported: validRows.length,
      targetEventId: targetEventId ?? null,
    },
  });

  revalidatePath("/admin/guests");
  return { success: true, batchId: batch.id, imported: validRows.length };
}
