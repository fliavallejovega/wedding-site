"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CircleCheck,
  Check,
  ExternalLink,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  UserCheck,
  AlertTriangle,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { approveGuestAction } from "@/modules/admin/actions/approve-guests";
import {
  getWhatsAppManualSendUrlAction,
  markWhatsAppInvitationManuallyAction,
  resendWhatsAppInvitationAction,
  sendWhatsAppInvitationAction,
  unmarkWhatsAppInvitationAction,
} from "@/modules/admin/actions/send-invitations";
import type { EventCommsData, EventCommsGuestRow } from "@/modules/admin/queries/event-comms";
import {
  BulkOperationProgress,
  type BulkOperationProgressState,
} from "@/modules/admin/components/bulk-operation-progress";
import { cn } from "@/lib/utils";
import type { GuestSide } from "@/types/database";

const WA_BROADCAST_DELAY_MS = 650;

type SideFilter = "all" | GuestSide;

function matchesSideFilter(guest: EventCommsGuestRow, filter: SideFilter): boolean {
  if (filter === "all") return true;
  return guest.side === filter;
}

function sideLabel(side: GuestSide | null): string {
  if (side === "novio") return "Novio";
  if (side === "novia") return "Novia";
  return "—";
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ProgressCard({
  title,
  percent,
  numerator,
  denominator,
  pendingLabel,
  pendingCount,
  accentClass,
  barClass,
}: {
  title: string;
  percent: number;
  numerator: number;
  denominator: number;
  pendingLabel: string;
  pendingCount: number;
  accentClass: string;
  barClass: string;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">{title}</p>
          <p className={cn("mt-2 text-3xl font-semibold tabular-nums", accentClass)}>{percent}%</p>
          <p className="mt-1 text-sm text-neutral-600">
            {numerator} de {denominator} completados
          </p>
        </div>
        <div
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-full",
            accentClass === "text-emerald-700" ? "bg-emerald-50" : "bg-sky-50"
          )}
        >
          <CircleCheck className={cn("h-5 w-5", accentClass)} aria-hidden />
        </div>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-neutral-100">
        <div
          className={cn("h-full rounded-full transition-all duration-500", barClass)}
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>
      <p className="mt-3 text-sm text-neutral-500">
        <span className="font-medium text-neutral-800">{pendingCount}</span> {pendingLabel}
      </p>
    </div>
  );
}

function GuestStatusBadge({ guest }: { guest: EventCommsGuestRow }) {
  if (guest.approval_status !== "approved") {
    return (
      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
        Acceso pendiente
      </span>
    );
  }
  if (!guest.phone?.trim()) {
    return (
      <span className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-xs text-neutral-600">
        Sin teléfono
      </span>
    );
  }
  if (!guest.username) {
    return (
      <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs text-violet-800">
        Falta usuario
      </span>
    );
  }
  if (guest.whatsapp_sent_at) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-xs text-green-800">
        <CircleCheck className="h-3 w-3" aria-hidden />
        WhatsApp enviado
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs text-sky-800">
      Listo para enviar
    </span>
  );
}

export function EventCommsPanel({ data }: { data: EventCommsData }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeAction, setActiveAction] = useState<"approve" | "whatsapp" | "whatsapp-exclusive" | null>(null);
  const [operationProgress, setOperationProgress] = useState<BulkOperationProgressState | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [openingWaId, setOpeningWaId] = useState<string | null>(null);
  const [sideFilter, setSideFilter] = useState<SideFilter>("all");
  const { stats, guests, defaultSessionConfigured, hasMultipleEvents } = data;

  const filteredGuests = guests.filter((g) => matchesSideFilter(g, sideFilter));
  const filteredPendingApproval = filteredGuests.filter((g) => g.approval_status === "pending").length;
  const filteredWhatsappPending = filteredGuests.filter(
    (g) =>
      g.approval_status === "approved" &&
      Boolean(g.phone?.trim()) &&
      Boolean(g.username) &&
      !g.whatsapp_sent_at
  ).length;
  const filteredExclusiveWhatsappPending = filteredGuests.filter(
    (g) =>
      g.exclusiveToEvent &&
      g.approval_status === "approved" &&
      Boolean(g.phone?.trim()) &&
      Boolean(g.username) &&
      !g.whatsapp_sent_at
  ).length;

  function canSendWhatsApp(guest: EventCommsGuestRow): boolean {
    return (
      guest.approval_status === "approved" &&
      Boolean(guest.phone?.trim()) &&
      Boolean(guest.username) &&
      defaultSessionConfigured
    );
  }

  function sendWhatsAppToGuest(guestId: string, guestName: string, alreadySent: boolean) {
    setResendingId(guestId);
    startTransition(async () => {
      try {
        const res = await resendWhatsAppInvitationAction(guestId, stats.eventSlug);
        if ("error" in res) toast.error(res.error);
        else {
          toast.success(
            alreadySent
              ? `WhatsApp reenviado a ${guestName}.`
              : `WhatsApp enviado a ${guestName}.`
          );
        }
        router.refresh();
      } catch {
        toast.error("No se pudo enviar el mensaje.");
      } finally {
        setResendingId(null);
      }
    });
  }

  function openWhatsAppManual(guestId: string, guestName: string) {
    setOpeningWaId(guestId);
    startTransition(async () => {
      try {
        const res = await getWhatsAppManualSendUrlAction(guestId, stats.eventSlug);
        if ("error" in res) {
          toast.error(res.error);
          return;
        }
        window.open(res.url, "_blank", "noopener,noreferrer");
        toast.success(`WhatsApp Web abierto para ${guestName}.`);
      } catch {
        toast.error("No se pudo abrir WhatsApp Web.");
      } finally {
        setOpeningWaId(null);
      }
    });
  }

  function markWhatsAppManually(guestId: string, guestName: string) {
    setMarkingId(guestId);
    startTransition(async () => {
      try {
        const res = await markWhatsAppInvitationManuallyAction(guestId, stats.eventSlug);
        if ("error" in res) toast.error(res.error);
        else toast.success(`${guestName} marcado como enviado.`);
        router.refresh();
      } catch {
        toast.error("No se pudo actualizar el estado.");
      } finally {
        setMarkingId(null);
      }
    });
  }

  function unmarkWhatsApp(guestId: string, guestName: string) {
    setMarkingId(guestId);
    startTransition(async () => {
      try {
        const res = await unmarkWhatsAppInvitationAction(guestId, stats.eventSlug);
        if ("error" in res) toast.error(res.error);
        else toast.success(`Marca de WhatsApp quitada para ${guestName}.`);
        router.refresh();
      } catch {
        toast.error("No se pudo actualizar el estado.");
      } finally {
        setMarkingId(null);
      }
    });
  }

  async function runApproveAll() {
    const pendingIds = filteredGuests
      .filter((g) => g.approval_status === "pending")
      .map((g) => g.id);
    if (pendingIds.length === 0) return;

    setActiveAction("approve");
    setOperationProgress({
      kind: "approve",
      done: 0,
      total: pendingIds.length,
      label: "Aprobando acceso…",
    });

    let approved = 0;
    let failed = 0;
    try {
      for (let i = 0; i < pendingIds.length; i++) {
        const res = await approveGuestAction(pendingIds[i]!);
        if ("success" in res) approved++;
        else failed++;
        setOperationProgress({
          kind: "approve",
          done: i + 1,
          total: pendingIds.length,
          label: "Aprobando acceso…",
        });
      }
      toast.success(
        `${approved} aprobados${failed ? `, ${failed} fallidos` : ""}.`
      );
      router.refresh();
    } catch {
      toast.error("Ocurrió un error inesperado.");
    } finally {
      setActiveAction(null);
      setOperationProgress(null);
    }
  }

  async function runWhatsAppBroadcast(exclusiveOnly = false) {
    const targetIds = filteredGuests
      .filter(
        (g) =>
          (!exclusiveOnly || g.exclusiveToEvent) &&
          g.approval_status === "approved" &&
          Boolean(g.phone?.trim()) &&
          Boolean(g.username) &&
          !g.whatsapp_sent_at
      )
      .map((g) => g.id);
    if (targetIds.length === 0) return;

    setActiveAction(exclusiveOnly ? "whatsapp-exclusive" : "whatsapp");
    setOperationProgress({
      kind: "whatsapp",
      done: 0,
      total: targetIds.length,
      label: "Enviando WhatsApp…",
    });

    let sent = 0;
    let failed = 0;
    try {
      for (let i = 0; i < targetIds.length; i++) {
        const res = await sendWhatsAppInvitationAction(targetIds[i]!, stats.eventSlug);
        if ("success" in res) sent++;
        else failed++;
        setOperationProgress({
          kind: "whatsapp",
          done: i + 1,
          total: targetIds.length,
          label: "Enviando WhatsApp…",
        });
        if (i < targetIds.length - 1) {
          await delay(WA_BROADCAST_DELAY_MS);
        }
      }
      toast.success(
        `${sent} mensajes enviados${failed ? `, ${failed} fallidos` : ""}.`
      );
      router.refresh();
    } catch {
      toast.error("Ocurrió un error inesperado.");
    } finally {
      setActiveAction(null);
      setOperationProgress(null);
    }
  }

  function runAction(fn: () => Promise<void>) {
    startTransition(() => fn());
  }

  const approveDisabled =
    isPending || filteredPendingApproval === 0 || Boolean(operationProgress);
  const whatsappDisabled =
    isPending ||
    filteredWhatsappPending === 0 ||
    !defaultSessionConfigured ||
    Boolean(operationProgress);
  const whatsappExclusiveDisabled =
    isPending ||
    filteredExclusiveWhatsappPending === 0 ||
    !defaultSessionConfigured ||
    Boolean(operationProgress);

  const sideFilterLabel =
    sideFilter === "all" ? "" : sideFilter === "novio" ? " (novio)" : " (novia)";

  return (
    <div className="space-y-8">
      {!defaultSessionConfigured ? (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            Conecta una sesión de WhatsApp predeterminada en{" "}
            <Link href="/admin/whatsapp" className="font-medium underline">
              Admin → WhatsApp
            </Link>{" "}
            antes de enviar invitaciones.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <ProgressCard
          title="Acceso aprobado"
          percent={stats.approvalPercent}
          numerator={stats.approved}
          denominator={stats.totalInvited}
          pendingCount={stats.pendingApproval}
          pendingLabel="por aprobar"
          accentClass="text-emerald-700"
          barClass="bg-emerald-500"
        />
        <ProgressCard
          title="WhatsApp enviado"
          percent={stats.whatsappPercent}
          numerator={stats.whatsappSent}
          denominator={stats.eligibleWhatsApp}
          pendingCount={stats.whatsappPending}
          pendingLabel="faltan por enviar"
          accentClass="text-sky-700"
          barClass="bg-sky-500"
        />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="comms-side-filter" className="text-xs font-medium text-neutral-500">
              Filtrar por lado
            </label>
            <select
              id="comms-side-filter"
              value={sideFilter}
              onChange={(e) => setSideFilter(e.target.value as SideFilter)}
              disabled={Boolean(operationProgress)}
              className="h-9 min-w-[10rem] rounded-md border border-neutral-200 bg-white px-3 text-sm"
            >
              <option value="all">Todos</option>
              <option value="novio">Novio</option>
              <option value="novia">Novia</option>
            </select>
          </div>
          {sideFilter !== "all" ? (
            <p className="pb-1 text-xs text-neutral-500">
              Mostrando {filteredGuests.length} de {guests.length} invitados
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={approveDisabled}
            onClick={() => runAction(runApproveAll)}
            className="gap-2"
          >
            {activeAction === "approve" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <UserCheck className="h-4 w-4" aria-hidden />
            )}
            Aprobar todos{sideFilterLabel} ({filteredPendingApproval})
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={whatsappDisabled}
            onClick={() => runAction(() => runWhatsAppBroadcast(false))}
            className="gap-2"
          >
            {activeAction === "whatsapp" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="h-4 w-4" aria-hidden />
            )}
            Enviar WhatsApp pendientes{sideFilterLabel} ({filteredWhatsappPending})
          </Button>

          {hasMultipleEvents ? (
            <Button
              type="button"
              variant="outline"
              disabled={whatsappExclusiveDisabled}
              onClick={() => runAction(() => runWhatsAppBroadcast(true))}
              className="gap-2"
              title={`Solo invitados exclusivos de ${stats.eventName}. Omite quienes también van a otro evento (p. ej. ya invitados por la civil).`}
            >
              {activeAction === "whatsapp-exclusive" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
              Solo {stats.eventName.toLowerCase()}{sideFilterLabel} ({filteredExclusiveWhatsappPending})
            </Button>
          ) : null}

          <Link
            href="/admin/whatsapp"
            className={cn(buttonVariants({ variant: "ghost" }), "gap-2")}
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            Plantilla y sesión
          </Link>
        </div>

        {operationProgress ? (
          <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3">
            <BulkOperationProgress
              progress={operationProgress}
              barClass={
                operationProgress.kind === "whatsapp" ? "bg-sky-500" : "bg-emerald-500"
              }
              trackClass="bg-neutral-100"
              className="text-neutral-700"
            />
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat label="Invitados al evento" value={stats.totalInvited} />
        <MiniStat label="Con teléfono" value={stats.withPhone} />
        <MiniStat label="Sin teléfono (aprobados)" value={stats.noPhoneApproved} />
        <MiniStat label="Rechazados" value={stats.rejected} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-neutral-200 bg-neutral-50">
            <tr>
              {["Nombre", "Lado", "Teléfono", "Acceso", "WhatsApp", "Estado", "Acciones"].map((h) => (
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
            {filteredGuests.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-neutral-400">
                  {guests.length === 0
                    ? "No hay invitados para este evento."
                    : "Ningún invitado coincide con el filtro."}
                </td>
              </tr>
            ) : (
              filteredGuests.map((guest) => (
                <tr key={guest.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/guests/${guest.id}`}
                      className="font-medium hover:underline"
                    >
                      {guest.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-600">{sideLabel(guest.side)}</td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-600">
                    {guest.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3 capitalize text-neutral-600">
                    {guest.approval_status === "approved"
                      ? "Aprobado"
                      : guest.approval_status === "rejected"
                        ? "Rechazado"
                        : "Pendiente"}
                  </td>
                  <td className="px-4 py-3 text-xs text-neutral-500">
                    {guest.whatsapp_sent_label ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <GuestStatusBadge guest={guest} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {guest.phone?.trim() ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={
                            isPending ||
                            openingWaId === guest.id ||
                            resendingId === guest.id ||
                            markingId === guest.id
                          }
                          onClick={() => openWhatsAppManual(guest.id, guest.name)}
                          className="gap-1"
                          title="Abrir WhatsApp Web con el mensaje de invitación"
                        >
                          {openingWaId === guest.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : (
                            <ExternalLink className="h-3 w-3" aria-hidden />
                          )}
                          WA manual
                        </Button>
                      ) : null}

                      {canSendWhatsApp(guest) ? (
                        <Button
                          type="button"
                          variant={guest.whatsapp_sent_at ? "outline" : "default"}
                          size="xs"
                          disabled={isPending || resendingId === guest.id || markingId === guest.id}
                          onClick={() =>
                            sendWhatsAppToGuest(
                              guest.id,
                              guest.name,
                              Boolean(guest.whatsapp_sent_at)
                            )
                          }
                          className="gap-1"
                        >
                          {resendingId === guest.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : guest.whatsapp_sent_at ? (
                            <RotateCcw className="h-3 w-3" aria-hidden />
                          ) : (
                            <Send className="h-3 w-3" aria-hidden />
                          )}
                          {guest.whatsapp_sent_at ? "Reenviar" : "Enviar"}
                        </Button>
                      ) : guest.approval_status === "approved" &&
                        guest.phone?.trim() &&
                        !guest.username ? (
                        <span className="text-xs text-violet-600">Aprobar acceso</span>
                      ) : guest.approval_status === "approved" && !guest.phone?.trim() ? (
                        <span className="text-xs text-neutral-400">Sin teléfono</span>
                      ) : !defaultSessionConfigured &&
                        guest.approval_status === "approved" &&
                        guest.phone?.trim() &&
                        guest.username ? (
                        <span className="text-xs text-neutral-400">Sin sesión WA</span>
                      ) : null}

                      {!guest.whatsapp_sent_at ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isPending || markingId === guest.id}
                          onClick={() => markWhatsAppManually(guest.id, guest.name)}
                          className="gap-1 text-neutral-600"
                          title="Marcar como enviado sin disparar WhatsApp"
                        >
                          {markingId === guest.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : (
                            <Check className="h-3 w-3" aria-hidden />
                          )}
                          Marcar enviado
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isPending || markingId === guest.id}
                          onClick={() => unmarkWhatsApp(guest.id, guest.name)}
                          className="gap-1 text-neutral-500"
                          title="Quitar marca de WhatsApp enviado"
                        >
                          {markingId === guest.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                          ) : (
                            <X className="h-3 w-3" aria-hidden />
                          )}
                          Quitar marca
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-neutral-900">{value}</p>
    </div>
  );
}
