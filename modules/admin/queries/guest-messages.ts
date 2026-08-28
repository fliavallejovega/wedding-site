import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getEventRsvpAdminRows } from "@/lib/wedding-events/event-scoped-queries";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import type { InvitationStatus } from "@/types/database";

export type GuestMessageRow = {
  /** Clave estable para listas (invitado + evento + mensaje). */
  entryId: string;
  id: string;
  guestName: string;
  username: string | null;
  familyGroup: string | null;
  message: string;
  status: InvitationStatus;
  respondedAt: string | null;
  invitationTypeName: string | null;
  /** Evento al que corresponde el mensaje (multi-evento). */
  eventName: string | null;
};

const GUEST_MESSAGE_SELECT =
  "id, name, username, family_group, family_group_id, is_family_primary, confirmation_notes, invitation_status, confirmed_at, declined_at, updated_at, invitation_types(name)";

type GuestMeta = {
  id: string;
  name: string;
  username: string | null;
  family_group: string | null;
  family_group_id: string | null;
  is_family_primary: boolean | null;
  invitation_types: { name: string } | null;
};

type MessageCandidate = GuestMessageRow & {
  familyGroupId: string | null;
  isFamilyPrimary: boolean;
};

function normalizeMessageKey(message: string): string {
  return message.trim().replace(/\s+/g, " ");
}

/**
 * RSVP familiar copia la misma nota a todos los miembros en BD.
 * En Mensajes mostramos una sola tarjeta por grupo+evento+mensaje idéntico.
 * Mensajes distintos dentro del mismo grupo siguen apareciendo por separado.
 */
function collapseDuplicateFamilyMessages(candidates: MessageCandidate[]): GuestMessageRow[] {
  const solo: GuestMessageRow[] = [];
  const familyBuckets = new Map<string, MessageCandidate[]>();

  for (const candidate of candidates) {
    if (!candidate.familyGroupId) {
      solo.push(candidate);
      continue;
    }

    const bucketKey = `${candidate.familyGroupId}|${candidate.eventName ?? "legacy"}|${normalizeMessageKey(candidate.message)}`;
    const bucket = familyBuckets.get(bucketKey) ?? [];
    bucket.push(candidate);
    familyBuckets.set(bucketKey, bucket);
  }

  const collapsed: GuestMessageRow[] = [...solo];

  for (const [bucketKey, bucket] of familyBuckets) {
    if (bucket.length === 1) {
      collapsed.push(bucket[0]);
      continue;
    }

    const representative =
      bucket.find((row) => row.isFamilyPrimary) ??
      bucket.toSorted((a, b) => a.guestName.localeCompare(b.guestName, "es"))[0];

    collapsed.push({
      ...representative,
      entryId: `family|${bucketKey}`,
    });
  }

  return collapsed;
}

function respondedAt(row: {
  confirmed_at: string | null;
  declined_at: string | null;
  updated_at: string;
}): string | null {
  return row.confirmed_at ?? row.declined_at ?? row.updated_at ?? null;
}

function sortMessages(messages: GuestMessageRow[]): GuestMessageRow[] {
  return [...messages].sort((a, b) => {
    const ta = a.respondedAt ? new Date(a.respondedAt).getTime() : 0;
    const tb = b.respondedAt ? new Date(b.respondedAt).getTime() : 0;
    return tb - ta;
  });
}

async function fetchGuestMeta(): Promise<{
  metaById: Record<string, GuestMeta>;
  error: string | null;
}> {
  const { data, error } = await adminClient
    .from("guests")
    .select(
      "id, name, username, family_group, family_group_id, is_family_primary, invitation_types(name)"
    )
    .is("deleted_at", null);

  if (error) return { metaById: {}, error: error.message };

  const metaById: Record<string, GuestMeta> = {};
  for (const row of (data ?? []) as GuestMeta[]) {
    metaById[row.id] = row;
  }
  return { metaById, error: null };
}

async function fetchLegacyGuestMessages(): Promise<{
  messages: GuestMessageRow[];
  error: string | null;
}> {
  const { data, error } = await adminClient
    .from("guests")
    .select(GUEST_MESSAGE_SELECT)
    .is("deleted_at", null)
    .not("confirmation_notes", "is", null)
    .neq("confirmation_notes", "")
    .order("confirmed_at", { ascending: false, nullsFirst: false });

  if (error) return { messages: [], error: error.message };

  const candidates: MessageCandidate[] = [];

  for (const raw of data ?? []) {
    const row = raw as Record<string, unknown>;
    const guestId = String(row.id);
    const message = String(row.confirmation_notes ?? "").trim();
    if (!message) continue;

    const invitationTypes = row.invitation_types as { name: string } | null;
    const familyGroupId = (row.family_group_id as string | null) ?? null;

    candidates.push({
      entryId: `${guestId}|legacy|${message}`,
      id: guestId,
      guestName: String(row.name ?? ""),
      username: (row.username as string | null) ?? null,
      familyGroup: (row.family_group as string | null) ?? null,
      familyGroupId,
      isFamilyPrimary: Boolean(row.is_family_primary),
      message,
      status: (row.invitation_status as InvitationStatus) ?? "pending",
      respondedAt: respondedAt({
        confirmed_at: (row.confirmed_at as string | null) ?? null,
        declined_at: (row.declined_at as string | null) ?? null,
        updated_at: String(row.updated_at ?? ""),
      }),
      invitationTypeName: invitationTypes?.name ?? null,
      eventName: null,
    });
  }

  return { messages: sortMessages(collapseDuplicateFamilyMessages(candidates)), error: null };
}

async function fetchMultiEventGuestMessages(): Promise<{
  messages: GuestMessageRow[];
  error: string | null;
}> {
  const [{ metaById, error: metaError }, events] = await Promise.all([
    fetchGuestMeta(),
    getWeddingEventsAdmin(),
  ]);

  if (metaError) return { messages: [], error: metaError };

  const activeEvents = events.filter((e) => e.is_active);
  const candidates: MessageCandidate[] = [];
  const seen = new Set<string>();

  for (const event of activeEvents) {
    const adminRows = await getEventRsvpAdminRows(event.id);

    for (const row of adminRows) {
      const message = row.notes?.trim();
      if (!message) continue;

      const meta = metaById[row.id];
      if (!meta) continue;

      const dedupeKey = `${row.id}|${event.id}|${message}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      candidates.push({
        entryId: dedupeKey,
        id: row.id,
        guestName: row.name,
        username: row.username ?? meta.username,
        familyGroup: meta.family_group,
        familyGroupId: meta.family_group_id,
        isFamilyPrimary: Boolean(meta.is_family_primary),
        message,
        status: row.status,
        respondedAt: row.confirmedAt ?? row.declinedAt,
        invitationTypeName: meta.invitation_types?.name ?? null,
        eventName: event.name,
      });
    }
  }

  // Respaldo: notas solo en guests.confirmation_notes sin fila de participación resuelta.
  const { data: legacyRows, error: legacyError } = await adminClient
    .from("guests")
    .select(GUEST_MESSAGE_SELECT)
    .is("deleted_at", null)
    .not("confirmation_notes", "is", null)
    .neq("confirmation_notes", "");

  if (legacyError) return { messages: [], error: legacyError.message };

  for (const raw of legacyRows ?? []) {
    const row = raw as Record<string, unknown>;
    const guestId = String(row.id);
    const meta = metaById[guestId];
    if (!meta) continue;

    const message = String(row.confirmation_notes ?? "").trim();
    if (!message) continue;

    const alreadyListed = candidates.some((m) => m.id === guestId && m.message === message);
    if (alreadyListed) continue;

    const dedupeKey = `${guestId}|legacy|${message}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const invitationTypes = row.invitation_types as { name: string } | null;
    const familyGroupId = (row.family_group_id as string | null) ?? null;

    candidates.push({
      entryId: dedupeKey,
      id: guestId,
      guestName: String(row.name ?? ""),
      username: (row.username as string | null) ?? null,
      familyGroup: (row.family_group as string | null) ?? null,
      familyGroupId,
      isFamilyPrimary: Boolean(row.is_family_primary),
      message,
      status: (row.invitation_status as InvitationStatus) ?? "pending",
      respondedAt: respondedAt({
        confirmed_at: (row.confirmed_at as string | null) ?? null,
        declined_at: (row.declined_at as string | null) ?? null,
        updated_at: String(row.updated_at ?? ""),
      }),
      invitationTypeName: invitationTypes?.name ?? null,
      eventName: null,
    });
  }

  return { messages: sortMessages(collapseDuplicateFamilyMessages(candidates)), error: null };
}

/**
 * Mensajes opcionales de invitados al confirmar RSVP.
 * Multi-evento: misma fuente que la columna «Notas» del panel RSVP (`getEventRsvpAdminRows`).
 * Grupos familiares: una tarjeta por mensaje idéntico (sin borrar datos en BD).
 */
export async function fetchGuestMessages(): Promise<{
  messages: GuestMessageRow[];
  error: string | null;
}> {
  if (isMultiEventWeddingEnabled()) {
    return fetchMultiEventGuestMessages();
  }
  return fetchLegacyGuestMessages();
}
