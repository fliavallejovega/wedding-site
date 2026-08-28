import { requireAdmin } from "@/lib/auth/session";
import { redirectLegacyWeddingRouteToPrimary } from "@/lib/wedding-events/legacy-redirects";
import { getTimelineEvents, getMusicTracks, getTimelineStats } from "@/modules/wedding/queries/timeline";
import { getVendors } from "@/modules/wedding/queries/vendors";
import { TimelineClient } from "@/modules/wedding/components/timeline/timeline-client";
import { readHubOrdenForceLive } from "@/lib/guest-hub/hub-orden-live";
import { readHubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";

export const metadata = { title: "Timeline — Boda" };

export default async function TimelinePage() {
  await requireAdmin();
  await redirectLegacyWeddingRouteToPrimary("timeline");
  const [events, tracks, vendors, hubOrdenForceLive, hubOrdenScheduledTest] = await Promise.all([
    getTimelineEvents(),
    getMusicTracks(),
    getVendors(),
    readHubOrdenForceLive(),
    readHubOrdenScheduledTestState(),
  ]);
  const stats = await getTimelineStats(events);
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Timeline / Run of Show</h1>
        <p className="text-sm text-neutral-500 mt-1">Orden del día y momentos del evento. Arrastra para reordenar.</p>
      </div>
      <TimelineClient
        events={events}
        vendors={vendors}
        tracks={tracks}
        stats={stats}
        hubOrdenForceLive={hubOrdenForceLive}
        hubOrdenScheduledTest={hubOrdenScheduledTest}
      />
    </div>
  );
}
