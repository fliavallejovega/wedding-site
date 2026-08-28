import { requireAdmin } from "@/lib/auth/session";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { getEventCommsData } from "@/modules/admin/queries/event-comms";
import { EventCommsPanel } from "@/modules/admin/components/event-comms-panel";

export async function EventCommsView({ eventSlug }: { eventSlug: string }) {
  await requireAdmin();
  const { event } = await resolveEventPageContext(eventSlug, "/admin/wedding");
  const data = await getEventCommsData(event.slug);

  if (!data) {
    return (
      <p className="text-sm text-neutral-500">No se encontró el evento solicitado.</p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">
          Comunicaciones — {data.stats.eventName}
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          Aprueba accesos y envía invitaciones por WhatsApp a los invitados de este evento.
        </p>
      </div>
      <EventCommsPanel data={data} />
    </div>
  );
}
