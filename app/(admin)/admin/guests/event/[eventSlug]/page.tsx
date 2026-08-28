import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { EventGuestsList } from "@/modules/admin/components/event-guests-list";

export const metadata = { title: "Invitados por evento" };

export default async function EventGuestsPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  // Redirects to legacy /admin/guests when the flag is OFF; resolves event otherwise.
  await resolveEventPageContext(eventSlug, "/admin/guests");

  return <EventGuestsList eventSlug={eventSlug} />;
}
