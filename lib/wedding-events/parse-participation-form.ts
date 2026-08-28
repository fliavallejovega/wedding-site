import type { WeddingEvent } from "@/lib/wedding-events/types";

export type ParticipationFormState = Record<
  string,
  { invited: boolean; max_attendees: number }
>;

export function parseParticipationFromForm(
  formData: FormData,
  events: WeddingEvent[]
): { wedding_event_id: string; invited: boolean; max_attendees: number }[] {
  return events
    .filter((e) => e.is_active)
    .map((ev) => ({
      wedding_event_id: ev.id,
      invited: formData.get(`participation_${ev.id}_invited`) === "on",
      max_attendees: Math.max(
        1,
        Number(formData.get(`participation_${ev.id}_max`) || formData.get("max_attendees") || 1)
      ),
    }));
}
