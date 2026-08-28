import { requireAdmin } from "@/lib/auth/session";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { getDayControlData } from "@/modules/wedding/queries/day-control";
import { DayControlClient } from "@/modules/wedding/components/day-control/day-control-client";

export const metadata = { title: "Día D evento — Boda" };

export default async function EventDayControlPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  await requireAdmin();
  const { eventSlug } = await params;
  const { event } = await resolveEventPageContext(eventSlug, "/admin/wedding/day-control");
  const rows = await getDayControlData(event.id);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Día D — {event.name}</h1>
        <p className="text-sm text-neutral-500 mt-1">Control en tiempo real del evento.</p>
      </div>
      <DayControlClient rows={rows} />
    </div>
  );
}
