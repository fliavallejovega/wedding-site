import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import type { ParticipationInput } from "@/modules/admin/actions/participation";

function formHasParticipationFields(
  formData: FormData,
  eventIds: string[]
): boolean {
  return eventIds.some(
    (id) =>
      formData.has(`participation_${id}_invited`) ||
      formData.has(`participation_${id}_max`)
  );
}

/** Union of events where any group member is invited; defaults to primary if empty. */
export async function inheritGroupParticipation(
  familyGroupId: string
): Promise<ParticipationInput[]> {
  const events = (await getWeddingEventsAdmin()).filter((e) => e.is_active);
  if (events.length === 0) return [];

  const primary = events.find((e) => e.is_primary) ?? events[0];

  const { data: members } = await adminClient
    .from("guests")
    .select("id")
    .eq("family_group_id", familyGroupId)
    .is("deleted_at", null);

  const memberIds = (members ?? []).map((m) => m.id);
  const invitedEventIds = new Set<string>();

  if (memberIds.length > 0) {
    const { data: parts } = await adminClient
      .from("guest_event_participation")
      .select("wedding_event_id")
      .in("guest_id", memberIds)
      .eq("invited", true);

    for (const p of parts ?? []) {
      invitedEventIds.add(p.wedding_event_id);
    }
  }

  if (invitedEventIds.size === 0 && primary) {
    invitedEventIds.add(primary.id);
  }

  return events.map((ev) => ({
    wedding_event_id: ev.id,
    invited: invitedEventIds.has(ev.id),
    max_attendees: 1,
  }));
}

export async function resolveParticipationForGuestForm(
  formData: FormData,
  familyGroupId?: string | null
): Promise<ParticipationInput[]> {
  const events = (await getWeddingEventsAdmin()).filter((e) => e.is_active);
  const eventIds = events.map((e) => e.id);

  if (formHasParticipationFields(formData, eventIds)) {
    const { parseParticipationFromForm } = await import(
      "@/lib/wedding-events/parse-participation-form"
    );
    return parseParticipationFromForm(formData, events);
  }

  if (familyGroupId) {
    return inheritGroupParticipation(familyGroupId);
  }

  const primary = events.find((e) => e.is_primary) ?? events[0];
  return events.map((ev) => ({
    wedding_event_id: ev.id,
    invited: ev.id === primary?.id,
    max_attendees: Math.max(1, Number(formData.get("max_attendees") || 1)),
  }));
}
