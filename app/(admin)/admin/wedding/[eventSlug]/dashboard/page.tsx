import { EventDashboardView } from "@/modules/wedding/components/event-dashboard-view";

export const metadata = { title: "Dashboard evento — Boda" };

export default async function EventDashboardPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  return <EventDashboardView eventSlug={eventSlug} />;
}
