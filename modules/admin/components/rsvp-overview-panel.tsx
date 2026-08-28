"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InvitationStatus } from "@/types/database";
import type {
  RsvpEventProgress,
  RsvpOverviewTableRow,
} from "@/modules/admin/queries/rsvp-overview";

const APPROVAL_LABELS: Record<string, string> = {
  pending: "Revisión pendiente",
  approved: "Acceso aprobado",
  rejected: "Rechazado",
};

const RSVP_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmó",
  declined: "No asiste",
};

const RSVP_COLORS: Record<InvitationStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  confirmed: "border-green-200 bg-green-50 text-green-700",
  declined: "border-red-200 bg-red-50 text-red-700",
};

type RsvpOverviewPanelProps = {
  events: RsvpEventProgress[];
  rows: RsvpOverviewTableRow[];
  title?: string;
  defaultOpen?: boolean;
  viewAllHref?: string;
};

export function RsvpOverviewPanel({
  events,
  rows,
  title = "Detalle de confirmaciones (RSVP)",
  defaultOpen = false,
  viewAllHref,
}: RsvpOverviewPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const pendingCount = useMemo(
    () => rows.filter((r) => r.rsvpStatus === "pending").length,
    [rows]
  );

  return (
    <section className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-neutral-50/80 transition-colors"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-neutral-400 transition-transform",
                open && "rotate-180"
              )}
            />
            <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5 ml-6">
            Solo cuenta la respuesta del invitado en la invitación — aprobar acceso no es RSVP.
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-100">
          {pendingCount} pendiente{pendingCount !== 1 ? "s" : ""}
        </span>
      </button>

      {open && (
        <div className="border-t border-neutral-100">
          {events.length > 0 && (
            <div className="grid gap-2 border-b border-neutral-100 bg-neutral-50/60 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <div
                  key={ev.eventId}
                  className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5"
                >
                  <p className="text-xs font-semibold text-neutral-800">{ev.eventName}</p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-600">
                    <span className="text-green-700 font-medium">
                      {ev.confirmed}/{ev.totalInvited} confirmados ({ev.confirmedPct}%)
                    </span>
                    <span className="text-amber-700 font-medium">
                      {ev.remaining} restantes ({ev.remainingPct}%)
                    </span>
                    {ev.declined > 0 && (
                      <span className="text-red-600">{ev.declined} declinó</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-400">
              No hay invitados registrados.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    {["Invitado", "Boda", "RSVP", "Asistentes", "Menú", "Mensaje"].map((h) => (
                      <th
                        key={h}
                        className="px-3 py-2.5 text-left text-[11px] font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {rows.map((row) => (
                    <tr key={`${row.guestId}-${row.eventId}`} className="hover:bg-neutral-50/80">
                      <td className="px-3 py-2.5 min-w-[140px]">
                        <Link
                          href={`/admin/guests/${row.guestId}`}
                          className="font-medium text-neutral-900 hover:underline"
                        >
                          {row.guestName}
                        </Link>
                        <div className="flex flex-wrap gap-x-2 text-[11px] text-neutral-500 mt-0.5">
                          {row.username && <span>@{row.username}</span>}
                          {row.familyGroup && <span>{row.familyGroup}</span>}
                          <span>{APPROVAL_LABELS[row.approvalStatus] ?? row.approvalStatus}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-neutral-700 whitespace-nowrap">
                        {row.eventName}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium",
                            RSVP_COLORS[row.rsvpStatus]
                          )}
                        >
                          {RSVP_LABELS[row.rsvpStatus]}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-neutral-600 whitespace-nowrap">
                        {row.rsvpStatus === "confirmed"
                          ? `${row.attendees} / ${row.maxAttendees}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-neutral-600 min-w-[120px] max-w-[200px]">
                        {row.mealSummary ? (
                          <span className="line-clamp-2" title={row.mealSummary}>
                            {row.mealSummary}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-neutral-600 min-w-[120px] max-w-[220px]">
                        {row.message ? (
                          <span className="line-clamp-2" title={row.message}>
                            {row.message}
                          </span>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewAllHref && pendingCount > 0 && (
            <div className="border-t border-neutral-100 px-4 py-2.5 text-center">
              <Link
                href={viewAllHref}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:underline"
              >
                Filtrar solo pendientes en invitados →
              </Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
