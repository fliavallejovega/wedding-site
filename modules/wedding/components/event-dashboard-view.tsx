import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import {
  getEventRsvpKpis,
  getEventSeatingKpis,
  getEventTimelineCount,
  getEventBudgetTotals,
} from "@/lib/wedding-events/event-scoped-queries";
import { RsvpOverviewPanelLoader } from "@/modules/admin/components/rsvp-overview-panel-loader";
import { getEventEngagementKpis } from "@/lib/wedding-events/analytics";
import { KpiCard } from "@/modules/wedding/components/shared/kpi-card";
import { Clock, Eye, LayoutGrid, MapPin, Send, Share2, UserCheck, Users } from "lucide-react";
import Link from "next/link";

export async function EventDashboardView({ eventSlug }: { eventSlug: string }) {
  await requireAdmin();
  const { event } = await resolveEventPageContext(eventSlug, "/admin/wedding/dashboard");

  const supabase = await createClient();
  const [rsvp, seating, timelineCount, budget, engagement] = await Promise.all([
    getEventRsvpKpis(event.id),
    getEventSeatingKpis(event.id),
    getEventTimelineCount(event.id),
    getEventBudgetTotals(event.id),
    getEventEngagementKpis(supabase, event.id),
  ]);

  const fmt = (n: number) =>
    new Intl.NumberFormat("es-PA", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Dashboard — {event.name}</h1>
        <p className="text-sm text-neutral-500 mt-1">Vista operativa del evento.</p>
      </div>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">RSVP — confirmación de asistencia</h2>
        <p className="text-xs text-neutral-500 mb-3">
          Solo cuenta cuando el invitado responde en la invitación; aprobar acceso en admin no confirma asistencia.
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Invitados" value={rsvp.totalInvited} icon={Users} />
          <KpiCard label="Confirmaron" value={rsvp.confirmed} icon={UserCheck} variant="success" />
          <KpiCard label="Sin confirmar" value={rsvp.pending} icon={Clock} variant={rsvp.pending > 0 ? "warning" : "default"} />
          <KpiCard label="Asistentes" value={rsvp.totalAttendees} icon={Users} />
        </div>
      </section>

      <RsvpOverviewPanelLoader
        eventId={event.id}
        viewAllHref={`/admin/wedding/${event.slug}/rsvp`}
      />

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Seating</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard label="Mesas" value={seating.tableCount} icon={LayoutGrid} />
          <KpiCard label="Asientos" value={seating.totalSeats} icon={Users} />
          <KpiCard label="Asignados" value={seating.assignmentCount} icon={UserCheck} />
        </div>
      </section>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Tracking</h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Visitas" value={engagement.visits} icon={Eye} />
          <KpiCard label="RSVP enviados" value={engagement.rsvpSent} icon={Send} />
          <KpiCard label="Clicks ubicación" value={engagement.locationClicks} icon={MapPin} />
          <KpiCard label="Clicks WhatsApp" value={engagement.whatsappClicks} icon={Share2} />
          <KpiCard label="Compartidos" value={engagement.shares} icon={Share2} />
        </div>
      </section>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">Operaciones</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <KpiCard label="Timeline" value={timelineCount} icon={Clock} />
          <KpiCard label="Presupuesto" value={fmt(budget.totalFinal)} icon={Clock} />
          <KpiCard label="Pagado" value={fmt(budget.totalPaid)} icon={Clock} variant="success" />
        </div>
      </section>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href={`/admin/wedding/${event.slug}/rsvp`}
          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50"
        >
          RSVP
        </Link>
        <Link
          href={`/admin/guests/event/${event.slug}`}
          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50"
        >
          Invitados
        </Link>
        <Link
          href={`/admin/wedding/${event.slug}/seating`}
          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50"
        >
          Seating
        </Link>
        <Link
          href={`/admin/wedding/${event.slug}/timeline`}
          className="px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50"
        >
          Timeline
        </Link>
      </div>
    </div>
  );
}
