import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { ImportGuestsClient } from "@/modules/admin/components/import-guests-client";

export default async function ImportGuestsPage() {
  const multiEvent = isMultiEventWeddingEnabled();
  const weddingEvents = multiEvent ? await getWeddingEventsAdmin() : [];
  const primaryEvent = weddingEvents.find((e) => e.is_primary) ?? weddingEvents[0] ?? null;

  return (
    <ImportGuestsClient
      multiEvent={multiEvent}
      defaultEventId={primaryEvent?.id ?? null}
      weddingEvents={weddingEvents.map((e) => ({
        id: e.id,
        slug: e.slug,
        name: e.name,
        is_primary: e.is_primary,
      }))}
    />
  );
}
