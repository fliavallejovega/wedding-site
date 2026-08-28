import { EventSeatingView } from "@/modules/wedding/components/event-seating-view";

export const metadata = { title: "Seating evento — Boda" };

export default async function EventSeatingPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  return <EventSeatingView eventSlug={eventSlug} />;
}
