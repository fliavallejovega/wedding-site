import { EventCommsView } from "@/modules/wedding/components/event-comms-view";

export const metadata = { title: "Comunicaciones — Boda" };

export default async function EventCommsPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  return <EventCommsView eventSlug={eventSlug} />;
}
