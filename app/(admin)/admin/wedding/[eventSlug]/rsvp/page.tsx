import { EventRsvpView } from "@/modules/wedding/components/event-rsvp-view";

export const metadata = { title: "RSVP evento — Boda" };

export default async function EventRsvpPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  return <EventRsvpView eventSlug={eventSlug} />;
}
