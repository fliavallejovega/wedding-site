import React from "react";
import Link from "next/link";
import type { GuestDashboardStats } from "@/modules/admin/queries/guest-dashboard-stats";

export function GuestStatsSection({
  general,
  rsvp,
  rsvpByEvent,
  eventStats,
  bothEventsCount,
  uniqueGuestTotal,
  multiEvent,
}: GuestDashboardStats) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-2">
          Confirmación de asistencia (RSVP)
        </h2>
        <p className="text-xs text-neutral-500 mb-3">
          Respuesta del invitado en la invitación. Distinto de la revisión interna de acceso.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <MiniStat label="Invitados" value={rsvp.totalInvited} />
          <MiniStat label="Confirmaron" value={rsvp.confirmed} accent="green" />
          <MiniStat label="Sin confirmar" value={rsvp.pending} accent="yellow" />
          <MiniStat label="No asisten" value={rsvp.declined} accent="red" />
          <MiniStat label="Asistentes" value={rsvp.totalAttendees} accent="blue" />
        </div>
      </div>

      {multiEvent && rsvpByEvent.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-2">
            RSVP por evento
          </h2>
          <p className="text-xs text-neutral-500 mb-3">
            El denominador coincide con el filtro de evento en la lista de invitados.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {rsvpByEvent.map((ev) => (
              <React.Fragment key={ev.eventId}>
                <MiniStat
                  label={`${ev.eventName}: confirmaron`}
                  value={`${ev.confirmed}/${ev.totalInvited}`}
                  accent="green"
                />
                <MiniStat
                  label={`${ev.eventName}: pendientes`}
                  value={ev.pending}
                  accent="yellow"
                />
                {ev.declined > 0 && (
                  <MiniStat
                    label={`${ev.eventName}: declinó`}
                    value={ev.declined}
                    accent="red"
                  />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-2">
          Revisión interna (acceso al sitio)
        </h2>
        <p className="text-xs text-neutral-500 mb-3">
          Aprobar solo habilita usuario y contraseña; no confirma asistencia a la boda.
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-9 gap-3">
          <MiniStat label="Total" value={general.total} />
          <MiniStat label="Revisión pend." value={general.pending} accent="yellow" />
          <MiniStat label="Acceso aprob." value={general.approved} accent="green" />
          <MiniStat label="Rechazados" value={general.rejected} accent="red" />
          <MiniStat label="Novio" value={general.novio} />
          <MiniStat label="Novia" value={general.novia} />
          <MiniStat label="Grupos fam." value={general.familyGroupCount} accent="purple" />
          {general.typeStatEntries.map(({ label, value }) => (
            <MiniStat key={label} label={label} value={value} accent="blue" />
          ))}
        </div>
      </div>

      {multiEvent && eventStats.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-400 mb-2">
            Invitados por evento
          </h2>
          <p className="text-xs text-neutral-500 mb-3">
            Religiosa y Civil incluyen a quienes van a ambas bodas. Total único no cuenta dos veces
            a los invitados de ambos eventos.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {eventStats.map((ev) => (
              <MiniStat
                key={ev.slug}
                label={`Invitados a ${ev.name}`}
                value={ev.count}
                accent="emerald"
                href={`/admin/guests?event=${ev.slug}`}
              />
            ))}
            {eventStats.length >= 2 && (
              <>
                <MiniStat
                  label="Ambas bodas"
                  value={bothEventsCount}
                  accent="indigo"
                  href="/admin/guests?event=both"
                />
                <MiniStat label="Total único" value={uniqueGuestTotal} accent="blue" />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  accent,
  href,
}: {
  label: string;
  value: number | string;
  accent?: "green" | "yellow" | "red" | "purple" | "blue" | "emerald" | "indigo";
  href?: string;
}) {
  const colors = {
    green: "text-green-700 bg-green-50 border-green-100",
    yellow: "text-yellow-700 bg-yellow-50 border-yellow-100",
    red: "text-red-700 bg-red-50 border-red-100",
    purple: "text-purple-700 bg-purple-50 border-purple-100",
    blue: "text-blue-700 bg-blue-50 border-blue-100",
    emerald: "text-emerald-700 bg-emerald-50 border-emerald-100",
    indigo: "text-indigo-700 bg-indigo-50 border-indigo-100",
  };
  const cls = accent
    ? colors[accent]
    : "text-neutral-700 bg-white border-neutral-200";

  const inner = (
    <>
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-xs mt-0.5 opacity-75">{label}</p>
      {href && (
        <p className="text-[10px] mt-1 underline opacity-60">Ver lista →</p>
      )}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={`block rounded-lg border px-3 py-3 text-center transition-opacity hover:opacity-90 ${cls}`}
      >
        {inner}
      </Link>
    );
  }

  return (
    <div className={`rounded-lg border px-3 py-3 text-center ${cls}`}>
      {inner}
    </div>
  );
}
