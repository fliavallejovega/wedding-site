import { fetchRsvpOverview } from "@/modules/admin/queries/rsvp-overview";
import { RsvpOverviewPanel } from "@/modules/admin/components/rsvp-overview-panel";

type RsvpOverviewPanelLoaderProps = {
  eventId?: string;
  title?: string;
  viewAllHref?: string;
  preloadedLegacyGuests?: Array<{
    id: string;
    name: string;
    username: string | null;
    family_group: string | null;
    approval_status: string;
    invitation_status: string;
    number_of_attendees: number | null;
    max_attendees: number | null;
    confirmation_notes: string | null;
  }>;
};

export async function RsvpOverviewPanelLoader({
  eventId,
  title,
  viewAllHref,
  preloadedLegacyGuests,
}: RsvpOverviewPanelLoaderProps) {
  const data = await fetchRsvpOverview({ eventId, preloadedLegacyGuests });
  return (
    <RsvpOverviewPanel
      events={data.events}
      rows={data.rows}
      title={title}
      viewAllHref={viewAllHref}
    />
  );
}
