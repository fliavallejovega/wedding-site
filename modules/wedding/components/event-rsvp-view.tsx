import { requireAdmin } from "@/lib/auth/session";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import {
  deriveEventRsvpKpisFromRows,
  getEventRsvpAdminRows,
} from "@/lib/wedding-events/event-scoped-queries";
import { EventRsvpPanel } from "@/modules/wedding/components/event-rsvp-panel";

export async function EventRsvpView({ eventSlug }: { eventSlug: string }) {
  await requireAdmin();
  const { event } = await resolveEventPageContext(eventSlug, "/admin/rsvp");
  const rows = await getEventRsvpAdminRows(event.id);
  const kpis = deriveEventRsvpKpisFromRows(rows);

  return (
    <EventRsvpPanel
      eventSlug={event.slug}
      eventName={event.name}
      weddingEventId={event.id}
      showPartyEditor={event.is_primary}
      rows={rows}
      kpis={kpis}
    />
  );
}
