"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import type { InvitationStatus, GuestEventParticipationRow } from "@/types/database";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";

export type ParticipationInput = {
  wedding_event_id: string;
  invited: boolean;
  max_attendees: number;
};

export async function upsertGuestParticipations(
  guestId: string,
  rows: ParticipationInput[]
): Promise<{ error?: string }> {
  await requireAdmin();

  for (const row of rows) {
    if (!row.invited) {
      const { error } = await adminClient
        .from("guest_event_participation")
        .upsert(
          {
            guest_id: guestId,
            wedding_event_id: row.wedding_event_id,
            invited: false,
            max_attendees: row.max_attendees,
            rsvp_status: "pending" as InvitationStatus,
            number_of_attendees: 0,
          },
          { onConflict: "guest_id,wedding_event_id" }
        );
      if (error) return { error: error.message };
      continue;
    }

    const { data: existing } = await adminClient
      .from("guest_event_participation")
      .select("id, rsvp_status, number_of_attendees")
      .eq("guest_id", guestId)
      .eq("wedding_event_id", row.wedding_event_id)
      .maybeSingle();

    const { error } = await adminClient.from("guest_event_participation").upsert(
      {
        guest_id: guestId,
        wedding_event_id: row.wedding_event_id,
        invited: true,
        max_attendees: row.max_attendees,
        rsvp_status: (existing?.rsvp_status ?? "pending") as InvitationStatus,
        number_of_attendees: existing?.number_of_attendees ?? 0,
      },
      { onConflict: "guest_id,wedding_event_id" }
    );
    if (error) return { error: error.message };
  }

  revalidatePath("/admin/guests");
  revalidatePath("/admin/rsvp");
  return {};
}

export async function bulkInviteGuestsToEvent(
  guestIds: string[],
  targetEventId: string,
  sourceEventId?: string
): Promise<{ error?: string; added?: number }> {
  await requireAdmin();

  const uniqueIds = [...new Set(guestIds.filter(Boolean))];
  if (uniqueIds.length === 0) return { error: "No hay invitados seleccionados." };

  const { data: guests, error: guestsError } = await adminClient
    .from("guests")
    .select("id, max_attendees")
    .in("id", uniqueIds);

  if (guestsError) return { error: guestsError.message };
  if (!guests?.length) return { error: "No se encontraron invitados." };

  const maxByGuest = new Map(guests.map((g) => [g.id, g.max_attendees ?? 1]));

  if (sourceEventId) {
    const { data: sourceParts } = await adminClient
      .from("guest_event_participation")
      .select("guest_id, max_attendees")
      .in("guest_id", uniqueIds)
      .eq("wedding_event_id", sourceEventId)
      .eq("invited", true);

    for (const p of sourceParts ?? []) {
      maxByGuest.set(p.guest_id, p.max_attendees ?? maxByGuest.get(p.guest_id) ?? 1);
    }
  }

  const { data: existingParts } = await adminClient
    .from("guest_event_participation")
    .select("guest_id, rsvp_status, number_of_attendees")
    .in("guest_id", uniqueIds)
    .eq("wedding_event_id", targetEventId);

  const existingByGuest = new Map(
    (existingParts ?? []).map((p) => [p.guest_id, p])
  );

  const rows = uniqueIds.map((guestId) => {
    const existing = existingByGuest.get(guestId);
    return {
      guest_id: guestId,
      wedding_event_id: targetEventId,
      invited: true,
      max_attendees: maxByGuest.get(guestId) ?? 1,
      rsvp_status: (existing?.rsvp_status ?? "pending") as InvitationStatus,
      number_of_attendees: existing?.number_of_attendees ?? 0,
    };
  });

  const { error } = await adminClient
    .from("guest_event_participation")
    .upsert(rows, { onConflict: "guest_id,wedding_event_id" });

  if (error) return { error: error.message };

  revalidatePath("/admin/guests");
  revalidatePath("/admin/rsvp");
  for (const slug of ["religious", "civil"] as const) {
    revalidatePath(`/admin/guests/event/${slug}`);
  }
  return { added: rows.length };
}

export async function bulkMoveGuestsBetweenEvents(
  guestIds: string[],
  fromEventId: string,
  toEventId: string
): Promise<{ error?: string; moved?: number }> {
  await requireAdmin();

  const uniqueIds = [...new Set(guestIds.filter(Boolean))];
  if (uniqueIds.length === 0) return { error: "No hay invitados seleccionados." };
  if (fromEventId === toEventId) {
    return { error: "El evento origen y destino son el mismo." };
  }

  const inviteResult = await bulkInviteGuestsToEvent(uniqueIds, toEventId, fromEventId);
  if (inviteResult.error) return { error: inviteResult.error };

  const { data: guests, error: guestsError } = await adminClient
    .from("guests")
    .select("id, max_attendees")
    .in("id", uniqueIds);

  if (guestsError) return { error: guestsError.message };

  const maxByGuest = new Map(
    (guests ?? []).map((g) => [g.id, g.max_attendees ?? 1])
  );

  const { data: sourceParts } = await adminClient
    .from("guest_event_participation")
    .select("guest_id, max_attendees")
    .in("guest_id", uniqueIds)
    .eq("wedding_event_id", fromEventId);

  for (const p of sourceParts ?? []) {
    maxByGuest.set(p.guest_id, p.max_attendees ?? maxByGuest.get(p.guest_id) ?? 1);
  }

  const uninviteRows = uniqueIds.map((guestId) => ({
    guest_id: guestId,
    wedding_event_id: fromEventId,
    invited: false,
    max_attendees: maxByGuest.get(guestId) ?? 1,
    rsvp_status: "pending" as InvitationStatus,
    number_of_attendees: 0,
  }));

  const { error: uninviteError } = await adminClient
    .from("guest_event_participation")
    .upsert(uninviteRows, { onConflict: "guest_id,wedding_event_id" });

  if (uninviteError) return { error: uninviteError.message };

  await adminClient
    .from("table_assignments")
    .delete()
    .in("guest_id", uniqueIds)
    .eq("wedding_event_id", fromEventId);

  revalidatePath("/admin/guests");
  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/seating");
  for (const slug of ["religious", "civil"] as const) {
    revalidatePath(`/admin/guests/event/${slug}`);
    revalidatePath(`/admin/wedding/${slug}/seating`);
  }

  return { moved: uniqueIds.length };
}

/** Re-ejecuta la lógica de 053_backfill_event_participation en runtime. */
export async function backfillEventParticipationAction(): Promise<
  { error: string } | { success: true; inserted: number; repaired: number }
> {
  await requireAdmin();

  const events = await getWeddingEventsAdmin();
  const activeEvents = events.filter((e) => e.is_active);
  const primary = activeEvents.find((e) => e.is_primary) ?? null;
  if (!primary) return { error: "No hay evento primario activo." };

  const { data: guests, error: guestsError } = await adminClient
    .from("guests")
    .select("id, max_attendees, invitation_status, number_of_attendees")
    .is("deleted_at", null);

  if (guestsError) return { error: guestsError.message };

  let inserted = 0;

  for (const g of guests ?? []) {
    const max = g.max_attendees ?? 1;
    for (const ev of activeEvents) {
      const { data: existing } = await adminClient
        .from("guest_event_participation")
        .select("id")
        .eq("guest_id", g.id)
        .eq("wedding_event_id", ev.id)
        .maybeSingle();

      if (existing) continue;

      const invited = ev.is_primary;
      const { error } = await adminClient.from("guest_event_participation").insert({
        guest_id: g.id,
        wedding_event_id: ev.id,
        invited,
        max_attendees: max,
        rsvp_status: (invited
          ? (g.invitation_status as InvitationStatus) ?? "pending"
          : "pending") as InvitationStatus,
        number_of_attendees: invited ? (g.number_of_attendees ?? 0) : 0,
      });

      if (!error) inserted += 1;
    }
  }

  let repaired = 0;
  const activeEventIds = new Set(activeEvents.map((e) => e.id));

  for (const g of guests ?? []) {
    const { data: parts } = await adminClient
      .from("guest_event_participation")
      .select("wedding_event_id, invited")
      .eq("guest_id", g.id);

    const hasActiveInvite = (parts ?? []).some(
      (p) => activeEventIds.has(p.wedding_event_id) && p.invited === true
    );
    if (hasActiveInvite) continue;

    const { data: primaryRow } = await adminClient
      .from("guest_event_participation")
      .select("id")
      .eq("guest_id", g.id)
      .eq("wedding_event_id", primary.id)
      .maybeSingle();

    if (primaryRow) {
      const { error } = await adminClient
        .from("guest_event_participation")
        .update({ invited: true, updated_at: new Date().toISOString() })
        .eq("id", primaryRow.id);
      if (!error) repaired += 1;
    } else {
      const { error } = await adminClient.from("guest_event_participation").insert({
        guest_id: g.id,
        wedding_event_id: primary.id,
        invited: true,
        max_attendees: g.max_attendees ?? 1,
        rsvp_status: (g.invitation_status as InvitationStatus) ?? "pending",
        number_of_attendees: g.number_of_attendees ?? 0,
      });
      if (!error) repaired += 1;
    }
  }

  revalidatePath("/admin/guests");
  revalidatePath("/admin/guests/grupos");
  revalidatePath("/admin/rsvp");
  for (const slug of ["religious", "civil"] as const) {
    revalidatePath(`/admin/guests/event/${slug}`);
  }

  return { success: true, inserted, repaired };
}

export async function getParticipationsForGuest(guestId: string): Promise<GuestEventParticipationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_event_participation")
    .select("*")
    .eq("guest_id", guestId);

  if (error) throw new Error(error.message);
  return (data ?? []) as GuestEventParticipationRow[];
}

export async function getAllParticipationsWithEvents() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_event_participation")
    .select("*, wedding_events(id, slug, name, sort_order)");

  if (error) throw new Error(error.message);
  return data ?? [];
}
