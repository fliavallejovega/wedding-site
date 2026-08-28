import type { WeddingEvent } from "@/lib/wedding-events/types";
import type { EventRsvpKpis } from "@/lib/wedding-events/event-scoped-queries";
import type { EventEngagementKpis } from "@/lib/wedding-events/analytics";
import { KpiCard } from "@/modules/wedding/components/shared/kpi-card";
import { Clock, UserCheck, UserX, Users } from "lucide-react";

export function EventComparison({
  events,
  kpisByEventId,
  engagementByEventId = {},
}: {
  events: WeddingEvent[];
  kpisByEventId: Record<string, EventRsvpKpis>;
  engagementByEventId?: Record<string, EventEngagementKpis>;
}) {
  const active = events.filter((e) => e.is_active);

  return (
    <section>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-3">
        Comparativa por evento
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {active.map((ev) => {
          const k = kpisByEventId[ev.id] ?? {
            totalInvited: 0,
            confirmed: 0,
            pending: 0,
            declined: 0,
            totalAttendees: 0,
          };
          const confirmRate =
            k.totalInvited > 0 ? Math.round((k.confirmed / k.totalInvited) * 100) : 0;

          return (
            <div
              key={ev.id}
              className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-neutral-900">{ev.name}</h3>
                {ev.is_primary && (
                  <span className="text-[10px] uppercase tracking-wide text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    Primario
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <KpiCard label="Invitados" value={k.totalInvited} icon={Users} />
                <KpiCard label="Confirmados" value={k.confirmed} icon={UserCheck} variant="success" />
                <KpiCard label="Pendientes" value={k.pending} icon={Clock} variant={k.pending > 0 ? "warning" : "default"} />
                <KpiCard label="Declinados" value={k.declined} icon={UserX} />
              </div>
              <div className="text-sm text-neutral-600">
                <span className="font-medium text-neutral-900">{k.totalAttendees}</span> asistentes confirmados
                {k.totalInvited > 0 && (
                  <span className="text-neutral-400"> · {confirmRate}% tasa de confirmación</span>
                )}
              </div>

              {engagementByEventId[ev.id] && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500 border-t border-neutral-100 pt-3">
                  <span>👁 {engagementByEventId[ev.id].visits} visitas</span>
                  <span>✉️ {engagementByEventId[ev.id].rsvpSent} RSVP enviados</span>
                  <span>📍 {engagementByEventId[ev.id].locationClicks} ubicación</span>
                  <span>💬 {engagementByEventId[ev.id].whatsappClicks} WhatsApp</span>
                  <span>🔗 {engagementByEventId[ev.id].shares} shares</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
