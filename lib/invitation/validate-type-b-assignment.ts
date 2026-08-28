import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import {
  getPrimaryEventId,
  guestInvitedToEvent,
  type GuestParticipationMap,
} from "@/lib/wedding-events/guest-invited";
import { getWeddingEvents } from "@/lib/wedding-events/queries";

/**
 * Type B (fiesta privada) is only valid for guests invited to the religious event.
 */
export async function guestHasReligiousParticipation(
  guestId: string
): Promise<boolean> {
  const events = await getWeddingEvents(false);
  const religious = events.find((e) => e.slug === "religious");
  if (!religious) return true;

  const { data: rows } = await adminClient
    .from("guest_event_participation")
    .select("wedding_event_id, invited")
    .eq("guest_id", guestId);

  const participationByGuest: GuestParticipationMap = {
    [guestId]: Object.fromEntries(
      (rows ?? []).map((r) => [r.wedding_event_id, { invited: r.invited }])
    ),
  };

  return guestInvitedToEvent(
    guestId,
    religious.id,
    participationByGuest,
    getPrimaryEventId(events)
  );
}

export async function isInvitationTypeBId(
  invitationTypeId: string | null
): Promise<boolean> {
  if (!invitationTypeId) return false;
  const { data } = await adminClient
    .from("invitation_types")
    .select("slug")
    .eq("id", invitationTypeId)
    .maybeSingle();
  return data?.slug === "invitation_type_b";
}

export async function validateTypeBAssignment(
  guestId: string,
  invitationTypeId: string | null,
  options?: { formData?: FormData }
): Promise<{ ok: true } | { error: string }> {
  const isB = await isInvitationTypeBId(invitationTypeId);
  if (!isB) return { ok: true };

  if (options?.formData && isMultiEventWeddingEnabled()) {
    return validateTypeBFromForm(invitationTypeId!, options.formData);
  }

  const hasReligious = await guestHasReligiousParticipation(guestId);
  if (!hasReligious) {
    return {
      error:
        "La Invitación B (fiesta) solo aplica a invitados de la boda religiosa.",
    };
  }
  return { ok: true };
}

/** Validate Type B before guest row exists (create form). */
export async function validateTypeBFromForm(
  invitationTypeId: string,
  formData: FormData
): Promise<{ ok: true } | { error: string }> {
  const isB = await isInvitationTypeBId(invitationTypeId);
  if (!isB) return { ok: true };
  if (!isMultiEventWeddingEnabled()) return { ok: true };

  const events = await getWeddingEvents(false);
  const religious = events.find((e) => e.slug === "religious");
  if (!religious) return { ok: true };

  const invited = formData.get(`participation_${religious.id}_invited`) === "on";
  if (!invited) {
    return {
      error:
        "La Invitación B (fiesta) solo aplica a invitados de la boda religiosa.",
    };
  }
  return { ok: true };
}
