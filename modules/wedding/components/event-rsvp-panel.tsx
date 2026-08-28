"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resendWhatsAppInvitationAction } from "@/modules/admin/actions/send-invitations";
import {
  resetEventSessionTrackingAction,
  resetGuestSessionTrackingAction,
} from "@/modules/admin/actions/guest-session-tracking";
import { PartyAttendanceEditor } from "@/modules/admin/components/party-attendance-editor";
import type { EventRsvpAdminRow, EventRsvpKpis } from "@/lib/wedding-events/event-scoped-queries";
import type { InvitationStatus } from "@/types/database";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinado",
};

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
  confirmed: "bg-green-50 text-green-700 border-green-200",
  declined: "bg-red-50 text-red-600 border-red-200",
};

type FilterKey = "all" | "no_session" | "no_confirm" | "follow_up";
type PartyFilterKey = "all" | "yes" | "no" | "pending";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "no_session", label: "Sin sesión" },
  { key: "no_confirm", label: "Sin confirmar" },
  { key: "follow_up", label: "Requieren seguimiento" },
];

export function EventRsvpPanel({
  eventSlug,
  eventName,
  weddingEventId,
  showPartyEditor = false,
  rows,
  kpis,
}: {
  eventSlug: string;
  eventName: string;
  weddingEventId: string;
  showPartyEditor?: boolean;
  rows: EventRsvpAdminRow[];
  kpis: EventRsvpKpis;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [partyFilter, setPartyFilter] = useState<PartyFilterKey>("all");
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loggedInCount = useMemo(
    () => rows.filter((r) => r.approvalStatus === "approved" && r.hasLoggedIn).length,
    [rows]
  );

  const partyAttendees = useMemo(
    () =>
      rows.filter((r) => r.status === "confirmed" && r.attendsParty === true).length,
    [rows]
  );

  const filtered = useMemo(() => {
    let list = rows;
    switch (filter) {
      case "no_session":
        list = list.filter((r) => r.approvalStatus === "approved" && !r.hasLoggedIn);
        break;
      case "no_confirm":
        list = list.filter((r) => r.status === "pending");
        break;
      case "follow_up":
        list = list.filter(
          (r) =>
            r.approvalStatus === "approved" &&
            Boolean(r.phone?.trim()) &&
            (!r.hasLoggedIn || r.status === "pending")
        );
        break;
      default:
        break;
    }

    if (!showPartyEditor || partyFilter === "all") return list;

    return list.filter((r) => {
      if (partyFilter === "yes") {
        return r.status === "confirmed" && r.attendsParty === true;
      }
      if (partyFilter === "no") return r.attendsParty === false;
      return r.attendsParty === null;
    });
  }, [filter, partyFilter, rows, showPartyEditor]);

  function resetSession(guestId: string, guestName: string) {
    if (
      !confirm(
        `¿Reiniciar el contador de sesión de ${guestName}? Volverá a aparecer como "Sin sesión".`
      )
    ) {
      return;
    }
    setResettingId(guestId);
    startTransition(async () => {
      try {
        const res = await resetGuestSessionTrackingAction(guestId, eventSlug);
        if ("error" in res) toast.error(res.error);
        else toast.success(`Sesión reiniciada para ${guestName}.`);
        router.refresh();
      } catch {
        toast.error("No se pudo reiniciar la sesión.");
      } finally {
        setResettingId(null);
      }
    });
  }

  function resetAllSessions() {
    if (
      !confirm(
        `¿Reiniciar sesión de los ${loggedInCount} invitados que ya iniciaron sesión en este evento?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      try {
        const res = await resetEventSessionTrackingAction(eventSlug);
        if ("error" in res) toast.error(res.error);
        else toast.success(`${res.reset} contadores de sesión reiniciados.`);
        router.refresh();
      } catch {
        toast.error("No se pudo reiniciar las sesiones.");
      }
    });
  }

  function resendToGuest(guestId: string, guestName: string) {
    setResendingId(guestId);
    startTransition(async () => {
      try {
        const res = await resendWhatsAppInvitationAction(guestId, eventSlug);
        if ("error" in res) toast.error(res.error);
        else toast.success(`WhatsApp reenviado a ${guestName}.`);
        router.refresh();
      } catch {
        toast.error("No se pudo reenviar el mensaje.");
      } finally {
        setResendingId(null);
      }
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">RSVP — {eventName}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Confirmaciones, acceso y seguimiento por WhatsApp para este evento.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-7">
        <StatCard label="Invitados" value={kpis.totalInvited} />
        <StatCard label="Confirmados" value={kpis.confirmed} accent="green" />
        <StatCard label="Pendientes" value={kpis.pending} accent="yellow" />
        <StatCard label="Declinados" value={kpis.declined} accent="red" />
        <StatCard label="Asistentes" value={kpis.totalAttendees} accent="blue" />
        {showPartyEditor ? (
          <StatCard
            label={`Fiesta (${eventName})`}
            value={partyAttendees}
            accent="blue"
            active={partyFilter === "yes"}
            onClick={() => setPartyFilter((current) => (current === "yes" ? "all" : "yes"))}
          />
        ) : null}
        <StatCard label="Sin sesión" value={kpis.notLoggedIn} accent="orange" />
        <StatCard label="Seguimiento" value={kpis.needsFollowUp} accent="purple" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === f.key
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
            )}
          >
            {f.label}
          </button>
        ))}
        {loggedInCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={isPending}
            onClick={resetAllSessions}
            className="ml-auto gap-1"
          >
            <Undo2 className="h-3 w-3" aria-hidden />
            Reiniciar sesión ({loggedInCount})
          </Button>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-lg border border-neutral-200">
        <table className="w-full text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50">
            <tr>
              {[
                "Nombre",
                "Usuario",
                "Acceso",
                "Sesión",
                "RSVP",
                "WhatsApp",
                "Asistentes",
                "Fiesta",
                "Fecha",
                "Notas",
                "Acciones",
              ].map((h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left text-xs font-medium uppercase text-neutral-500"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-10 text-center text-neutral-400">
                  No hay invitados en este filtro.
                </td>
              </tr>
            ) : (
              filtered.map((g) => (
                <tr key={g.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/admin/guests/${g.id}`} className="hover:underline">
                      {g.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500">
                    {g.username ?? "—"}
                  </td>
                  <td className="px-4 py-3 capitalize text-neutral-600">
                    {g.approvalStatus === "approved"
                      ? "Aprobado"
                      : g.approvalStatus === "rejected"
                        ? "Rechazado"
                        : "Pendiente"}
                  </td>
                  <td className="px-4 py-3">
                    {g.approvalStatus !== "approved" ? (
                      <span className="text-xs text-neutral-400">—</span>
                    ) : g.hasLoggedIn ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-xs text-green-800">
                          Inició sesión
                        </span>
                        {g.firstLoginAtLabel ? (
                          <span className="text-[11px] text-neutral-400">{g.firstLoginAtLabel}</span>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isPending || resettingId === g.id}
                          onClick={() => resetSession(g.id, g.name)}
                          className="h-auto gap-1 px-1 py-0 text-[11px] text-neutral-500 hover:text-neutral-800"
                        >
                          {resettingId === g.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : (
                            <Undo2 className="h-3 w-3" aria-hidden />
                          )}
                          Reiniciar sesión
                        </Button>
                      </div>
                    ) : (
                      <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs text-orange-800">
                        Sin sesión
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${STATUS_COLORS[g.status]}`}
                    >
                      {STATUS_LABELS[g.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-500">
                    {g.whatsappSentLabel ?? "—"}
                    {g.whatsappFollowupLabel ? (
                      <span className="mt-0.5 block text-[11px] text-neutral-400">
                        Recordatorio: {g.whatsappFollowupLabel}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {g.attendees} / {g.max}
                  </td>
                  <td className="px-4 py-3">
                    {showPartyEditor ? (
                      <PartyAttendanceEditor
                        guestId={g.id}
                        weddingEventId={weddingEventId}
                        value={g.attendsParty}
                      />
                    ) : g.attendsParty === true ? (
                      <span className="inline-flex rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-xs text-green-800">
                        Sí
                      </span>
                    ) : g.attendsParty === false ? (
                      <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-600">
                        No
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-yellow-200 bg-yellow-50 px-2 py-0.5 text-xs text-yellow-700">
                        Pendiente
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-400">
                    {g.confirmedAtLabel ?? "—"}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-neutral-500">{g.notes ?? "—"}</td>
                  <td className="px-4 py-3">
                    {g.canResendWhatsApp ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isPending || resendingId === g.id}
                        onClick={() => resendToGuest(g.id, g.name)}
                        className="gap-1"
                      >
                        {resendingId === g.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                        ) : (
                          <RotateCcw className="h-3 w-3" aria-hidden />
                        )}
                        Reenviar
                      </Button>
                    ) : (
                      <span className="text-xs text-neutral-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-neutral-500">
        El recordatorio automático por WhatsApp se envía a los 3 días si el invitado no ha
        iniciado sesión o no ha confirmado RSVP (una vez por invitado).
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
  active,
  onClick,
}: {
  label: string;
  value: number;
  accent?: "green" | "yellow" | "red" | "blue" | "orange" | "purple";
  active?: boolean;
  onClick?: () => void;
}) {
  const colors = {
    green: "text-green-600",
    yellow: "text-yellow-600",
    red: "text-red-600",
    blue: "text-blue-600",
    orange: "text-orange-600",
    purple: "text-purple-600",
  };

  const className = cn(
    "rounded-lg border bg-white px-4 py-4 text-left transition-colors",
    active ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200",
    onClick && !active && "hover:border-neutral-400"
  );

  const content = (
    <>
      <p className="text-xs font-medium uppercase text-neutral-400">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-2xl font-semibold tabular-nums",
          accent ? colors[accent] : "text-neutral-900"
        )}
      >
        {value}
      </p>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
