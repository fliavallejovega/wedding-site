"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { getEventRsvpAdminRows } from "@/lib/wedding-events/event-scoped-queries";
import { writeAuditLog } from "@/server/admin/audit";

const guestIdSchema = z.string().uuid();

/** Reinicia first_login_at (y recordatorio WA) para volver a probar el flujo de sesión. */
export async function resetGuestSessionTrackingAction(
  guestId: string,
  eventSlug?: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();
  const parsed = guestIdSchema.safeParse(guestId);
  if (!parsed.success) return { error: "ID de invitado inválido." };

  const { error } = await adminClient
    .from("guests")
    .update({
      first_login_at: null,
      whatsapp_followup_sent_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "reset_guest_session_tracking",
    entity: "guests",
    entityId: guestId,
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  if (eventSlug) {
    revalidatePath(`/admin/wedding/${eventSlug}/rsvp`);
    revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
  }
  return { success: true };
}

/** Reinicia el seguimiento de sesión de todos los invitados del evento que ya iniciaron sesión. */
export async function resetEventSessionTrackingAction(
  eventSlug: string
): Promise<{ success: true; reset: number } | { error: string }> {
  const actor = await requireAdmin();
  const { getEventBySlug } = await import("@/lib/wedding-events/queries");
  const event = await getEventBySlug(eventSlug);
  if (!event) return { error: "Evento no encontrado." };

  const rows = await getEventRsvpAdminRows(event.id);
  const ids = rows
    .filter((r) => r.approvalStatus === "approved" && r.hasLoggedIn)
    .map((r) => r.id);

  if (ids.length === 0) return { success: true, reset: 0 };

  const { error } = await adminClient
    .from("guests")
    .update({
      first_login_at: null,
      whatsapp_followup_sent_at: null,
      updated_at: new Date().toISOString(),
    })
    .in("id", ids);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "reset_event_session_tracking",
    entity: "wedding_events",
    entityId: event.id,
    metadata: { guest_count: ids.length },
  });

  revalidatePath(`/admin/wedding/${eventSlug}/rsvp`);
  revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
  revalidatePath("/admin/guests");
  return { success: true, reset: ids.length };
}
