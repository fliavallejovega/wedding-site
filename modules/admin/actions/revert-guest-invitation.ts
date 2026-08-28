"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { deleteGuestMealChoices } from "@/lib/guest/meal-choices";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import type { InvitationStatus } from "@/types/database";
import type { Database } from "@/types/database";

export type RevertGuestInvitationResult = { success: true } | { error: string };

type GuestUpdate = Database["public"]["Tables"]["guests"]["Update"];

type RevertGuestInvitationOptions = {
  /** Si true, también revoca el acceso (login). Por defecto solo resetea RSVP/hub. */
  revokeAccess?: boolean;
};

function hasReceptionRsvpProgress(status: InvitationStatus | null | undefined): boolean {
  return status != null && status !== "pending";
}

/**
 * Devuelve al invitado a la invitación inicial (sin hub).
 * Por defecto mantiene el acceso aprobado para que pueda seguir entrando con su nombre.
 */
export async function revertGuestToInitialInvitationAction(
  guestId: string,
  options?: RevertGuestInvitationOptions
): Promise<RevertGuestInvitationResult> {
  const revokeAccess = options?.revokeAccess ?? false;
  const actor = await requireAdmin();

  const { data: guest, error: guestErr } = await adminClient
    .from("guests")
    .select(
      "id, name, approval_status, invitation_status, reception_rsvp_status, number_of_attendees, confirmation_notes"
    )
    .eq("id", guestId)
    .is("deleted_at", null)
    .single();

  if (guestErr || !guest) return { error: "Invitado no encontrado." };

  let hasEventRsvpProgress = false;
  if (isMultiEventWeddingEnabled()) {
    const { data: participations } = await adminClient
      .from("guest_event_participation")
      .select("rsvp_status, number_of_attendees, confirmation_notes")
      .eq("guest_id", guestId);

    hasEventRsvpProgress =
      participations?.some(
        (row) =>
          row.rsvp_status !== "pending" ||
          (row.number_of_attendees ?? 0) > 0 ||
          Boolean(row.confirmation_notes?.trim())
      ) ?? false;
  }

  const needsRsvpReset =
    guest.invitation_status !== "pending" ||
    hasReceptionRsvpProgress(guest.reception_rsvp_status) ||
    hasEventRsvpProgress ||
    (guest.number_of_attendees ?? 0) > 0 ||
    Boolean(guest.confirmation_notes?.trim());

  const needsAccessRevoke = revokeAccess && guest.approval_status !== "pending";

  if (!needsRsvpReset && !needsAccessRevoke) {
    return {
      error: revokeAccess
        ? "El invitado ya está en invitación inicial y sin acceso aprobado."
        : "El invitado ya está en invitación inicial. Marca «Revocar acceso» si quieres quitar el login.",
    };
  }

  const now = new Date().toISOString();
  const update: GuestUpdate = {
    active: true,
    updated_at: now,
  };

  if (needsRsvpReset) {
    update.invitation_status = "pending";
    update.number_of_attendees = 0;
    update.vegetarian_attendees = 0;
    update.is_vegetarian = null;
    update.confirmed_at = null;
    update.declined_at = null;
    update.confirmation_notes = null;
    update.reception_rsvp_status = "pending";
    update.reception_attendees = 0;
    update.reception_confirmed_at = null;
    update.reception_declined_at = null;
  }

  if (needsAccessRevoke) {
    update.approval_status = "pending";
    update.approved_at = null;
    update.approved_by = null;
  }

  const { error: updateError } = await adminClient
    .from("guests")
    .update(update)
    .eq("id", guestId);

  if (updateError) return { error: updateError.message };

  if (needsRsvpReset) {
    await deleteGuestMealChoices(adminClient, guestId);

    if (isMultiEventWeddingEnabled()) {
      const { error: partError } = await adminClient
        .from("guest_event_participation")
        .update({
          rsvp_status: "pending",
          number_of_attendees: 0,
          vegetarian_attendees: 0,
          is_vegetarian: null,
          confirmation_notes: null,
          confirmed_at: null,
          declined_at: null,
          updated_at: now,
        })
        .eq("guest_id", guestId);

      if (partError) return { error: "No se pudo resetear la participación por evento." };
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "revert_guest_invitation",
    entity: "guests",
    entityId: guestId,
    metadata: {
      name: guest.name,
      revokeAccess: needsAccessRevoke,
      resetRsvp: needsRsvpReset,
      previousApproval: guest.approval_status,
      previousRsvp: guest.invitation_status,
    },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  revalidatePath("/invite");
  return { success: true };
}
