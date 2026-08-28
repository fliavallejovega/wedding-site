import type { InvitationContent } from "@/modules/invitation/queries";

export type EventContentAudit = { ok: boolean; missing: string[] };

/** Comprueba que el contenido de un evento tenga fecha, lugar e itinerario mínimo. */
export function auditEventInvitationContent(
  content: InvitationContent | undefined
): EventContentAudit {
  const missing: string[] = [];
  if (!content?.wedding_date?.trim()) missing.push("wedding_date");
  if (!content?.ceremony_time?.trim() && !content?.venue_name?.trim()) {
    missing.push("ceremony_time o venue_name");
  }
  const hasGxSchedule =
    content?.guest_experience_enabled &&
    content.gx_schedule.some(
      (s) => !!(s.title?.trim() || s.time?.trim() || s.description?.trim())
    );
  const hasItinerary = !!content?.itinerary?.trim();
  if (!hasGxSchedule && !hasItinerary) missing.push("gx_schedule o itinerary");
  return { ok: missing.length === 0, missing };
}
