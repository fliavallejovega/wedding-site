"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent, getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { syncPrimaryParticipationToGuestLegacy } from "@/lib/wedding-events/sync-primary-rsvp";
import type { InvitationStatus } from "@/types/database";

const updateRsvpStatusSchema = z.object({
  guestId: z.string().uuid(),
  weddingEventId: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "declined"]),
});

function timestampsForStatus(status: InvitationStatus) {
  const now = new Date().toISOString();
  if (status === "confirmed") return { confirmed_at: now, declined_at: null };
  if (status === "declined") return { confirmed_at: null, declined_at: now };
  return { confirmed_at: null, declined_at: null };
}

export async function adminUpdateGuestRsvpStatusAction(
  input: z.infer<typeof updateRsvpStatusSchema>
): Promise<{ error: string } | { success: true }> {
  const actor = await requireAdmin();
  const parsed = updateRsvpStatusSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { guestId, weddingEventId, status } = parsed.data;
  const timestamps = timestampsForStatus(status);

  const { data: guest, error: guestError } = await adminClient
    .from("guests")
    .select("id, name, max_attendees, number_of_attendees")
    .eq("id", guestId)
    .is("deleted_at", null)
    .maybeSingle();

  if (guestError || !guest) return { error: "Invitado no encontrado." };

  const maxAttendees = guest.max_attendees ?? 1;

  if (!isMultiEventWeddingEnabled()) {
    const numberOfAttendees =
      status === "confirmed" ? Math.max(guest.number_of_attendees ?? 0, 1) : 0;

    const { error } = await adminClient
      .from("guests")
      .update({
        invitation_status: status,
        number_of_attendees: numberOfAttendees,
        ...timestamps,
      })
      .eq("id", guestId);

    if (error) return { error: error.message };
  } else {
    const { data: existing } = await adminClient
      .from("guest_event_participation")
      .select("id, number_of_attendees, invited, max_attendees")
      .eq("guest_id", guestId)
      .eq("wedding_event_id", weddingEventId)
      .maybeSingle();

    const attendees =
      status === "confirmed"
        ? Math.max(
            existing?.number_of_attendees ?? guest.number_of_attendees ?? 0,
            1
          )
        : 0;

    const { error } = await adminClient.from("guest_event_participation").upsert(
      {
        guest_id: guestId,
        wedding_event_id: weddingEventId,
        invited: existing?.invited ?? true,
        max_attendees: existing?.max_attendees ?? maxAttendees,
        rsvp_status: status,
        number_of_attendees: attendees,
        ...timestamps,
      },
      { onConflict: "guest_id,wedding_event_id" }
    );

    if (error) return { error: error.message };

    const primary = await getPrimaryEvent();
    if (primary?.id === weddingEventId) {
      await syncPrimaryParticipationToGuestLegacy(guestId);
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "admin_update_rsvp_status",
    entity: "guest",
    entityId: guestId,
    metadata: { weddingEventId, status },
  });

  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/guests");
  const events = await getWeddingEventsAdmin();
  for (const ev of events) {
    revalidatePath(`/admin/wedding/${ev.slug}/rsvp`);
  }

  return { success: true };
}

const updateAttendsPartySchema = z.object({
  guestId: z.string().uuid(),
  weddingEventId: z.string().uuid().optional(),
  attendsParty: z.enum(["yes", "no", "pending"]),
});

export async function adminUpdateGuestAttendsPartyAction(
  input: z.infer<typeof updateAttendsPartySchema>
): Promise<{ error: string } | { success: true }> {
  const actor = await requireAdmin();
  const parsed = updateAttendsPartySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { guestId, weddingEventId, attendsParty } = parsed.data;
  const attends_party =
    attendsParty === "yes" ? true : attendsParty === "no" ? false : null;

  const { data: guest, error: guestError } = await adminClient
    .from("guests")
    .select("id, name, max_attendees")
    .eq("id", guestId)
    .is("deleted_at", null)
    .maybeSingle();

  if (guestError || !guest) return { error: "Invitado no encontrado." };

  const { error: guestUpdateError } = await adminClient
    .from("guests")
    .update({ attends_party })
    .eq("id", guestId);

  if (guestUpdateError) return { error: guestUpdateError.message };

  if (isMultiEventWeddingEnabled() && weddingEventId) {
    const { data: existing } = await adminClient
      .from("guest_event_participation")
      .select("id")
      .eq("guest_id", guestId)
      .eq("wedding_event_id", weddingEventId)
      .maybeSingle();

    if (existing) {
      const { error } = await adminClient
        .from("guest_event_participation")
        .update({ attends_party })
        .eq("id", existing.id);

      if (error) return { error: error.message };
    } else {
      const { error } = await adminClient.from("guest_event_participation").insert({
        guest_id: guestId,
        wedding_event_id: weddingEventId,
        invited: true,
        max_attendees: guest.max_attendees ?? 1,
        rsvp_status: "pending",
        attends_party,
      });

      if (error) return { error: error.message };
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "admin_update_attends_party",
    entity: "guest",
    entityId: guestId,
    metadata: { weddingEventId, attends_party },
  });

  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/guests");
  const events = await getWeddingEventsAdmin();
  for (const ev of events) {
    revalidatePath(`/admin/wedding/${ev.slug}/rsvp`);
  }

  return { success: true };
}
