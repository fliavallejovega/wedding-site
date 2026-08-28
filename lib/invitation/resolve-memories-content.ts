import type { InvitationContent } from "@/modules/invitation/queries";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

type EventLocationFields = {
  event_time?: string | null;
  venue_name?: string | null;
  venue_address?: string | null;
  venue_latitude?: number | null;
  venue_longitude?: number | null;
};

function hasCeremonyLocation(content: InvitationContent): boolean {
  return Boolean(
    content.ceremony_time?.trim() ||
      content.venue_name?.trim() ||
      content.venue_address?.trim() ||
      content.venue_lat?.trim() ||
      content.venue_lng?.trim() ||
      content.maps_url_override?.trim()
  );
}

function overlayEventLocation(
  content: InvitationContent,
  event: EventLocationFields
): InvitationContent {
  const next = { ...content };
  if (!next.ceremony_time?.trim() && event.event_time) next.ceremony_time = event.event_time;
  if (!next.venue_name?.trim() && event.venue_name) next.venue_name = event.venue_name;
  if (!next.venue_address?.trim() && event.venue_address) next.venue_address = event.venue_address;
  if (!next.venue_lat?.trim() && event.venue_latitude != null)
    next.venue_lat = String(event.venue_latitude);
  if (!next.venue_lng?.trim() && event.venue_longitude != null)
    next.venue_lng = String(event.venue_longitude);
  return next;
}

/**
 * Memories usa un solo bloque de ceremonia. Con multi-evento, los datos de lugar
 * viven en `eventContents` (evento + CMS por evento), no siempre en `content` global.
 */
export function resolveMemoriesInvitationContent(
  content: InvitationContent,
  eventRsvps: EventGuestRsvpState[],
  eventContents: Record<string, InvitationContent>
): InvitationContent {
  const primaryId = eventRsvps[0]?.weddingEventId;
  if (!primaryId) return content;
  return eventContents[primaryId] ?? content;
}

/** Rellena lugar de ceremonia desde el evento primario si el CMS global está vacío. */
export function withPrimaryEventLocationFallback(
  content: InvitationContent,
  primaryEvent: EventLocationFields | null | undefined
): InvitationContent {
  if (!primaryEvent || hasCeremonyLocation(content)) return content;
  return overlayEventLocation(content, primaryEvent);
}
