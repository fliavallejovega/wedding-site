import { requireAdmin } from "@/lib/auth/session";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { getTimelineEvents, getMusicTracks, getTimelineStats } from "@/modules/wedding/queries/timeline";
import { getVendors } from "@/modules/wedding/queries/vendors";
import { TimelineClient } from "@/modules/wedding/components/timeline/timeline-client";
import { readHubOrdenForceLive } from "@/lib/guest-hub/hub-orden-live";
import { readHubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";

export const metadata = { title: "Timeline evento — Boda" };

export default async function EventTimelinePage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  await requireAdmin();
  const { eventSlug } = await params;
  const { event } = await resolveEventPageContext(eventSlug, "/admin/wedding/timeline");

  const [events, tracks, vendors, hubOrdenForceLive, hubOrdenScheduledTest] = await Promise.all([
    getTimelineEvents(event.id),
    getMusicTracks(),
    getVendors(),
    readHubOrdenForceLive(),
    readHubOrdenScheduledTestState(),
  ]);
  const stats = await getTimelineStats(events);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Timeline — {event.name}</h1>
        <p className="text-sm text-neutral-500 mt-1">Orden del día para este evento.</p>
      </div>
      <TimelineClient
        events={events}
        vendors={vendors}
        tracks={tracks}
        stats={stats}
        hubOrdenForceLive={hubOrdenForceLive}
        hubOrdenScheduledTest={hubOrdenScheduledTest}
        weddingEventId={event.id}
      />
    </div>
  );
}
