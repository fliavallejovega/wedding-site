import { Suspense } from "react";
import { GuestStatsSection } from "@/modules/admin/components/guest-stats-section";
import { buildGuestDashboardStats } from "@/modules/admin/queries/guest-dashboard-stats";
import type { FetchAdminGuestsResult } from "@/modules/admin/queries/list-guests";
import type { GuestParticipationMap } from "@/lib/wedding-events/guest-invited";
import type { InvitationStatus } from "@/types/database";

function StatsFallback() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="h-24 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100"
        />
      ))}
    </div>
  );
}

async function GuestsStatsContent({
  guestsFetch,
  invitationTypes,
  activeEvents,
  participationByGuest,
  participationRsvpRows,
  multiEvent,
}: {
  guestsFetch: Promise<FetchAdminGuestsResult>;
  invitationTypes: { id: string; slug: string; name: string }[];
  activeEvents: { id: string; slug: string; name: string; is_primary?: boolean }[];
  participationByGuest: GuestParticipationMap;
  participationRsvpRows: {
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
    rsvp_status: InvitationStatus | null;
    number_of_attendees: number | null;
  }[];
  multiEvent: boolean;
}) {
  const { guests } = await guestsFetch;
  const dashboardStats = await buildGuestDashboardStats({
    guests,
    invitationTypes,
    activeEvents,
    participationByGuest,
    participationRsvpRows,
    multiEvent,
  });

  return <GuestStatsSection {...dashboardStats} />;
}

export function GuestsStatsAsync(props: {
  guestsFetch: Promise<FetchAdminGuestsResult>;
  invitationTypes: { id: string; slug: string; name: string }[];
  activeEvents: { id: string; slug: string; name: string; is_primary?: boolean }[];
  participationByGuest: GuestParticipationMap;
  participationRsvpRows: {
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
    rsvp_status: InvitationStatus | null;
    number_of_attendees: number | null;
  }[];
  multiEvent: boolean;
}) {
  return (
    <Suspense fallback={<StatsFallback />}>
      <GuestsStatsContent {...props} />
    </Suspense>
  );
}
