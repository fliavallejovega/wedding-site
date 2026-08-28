"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarClock, Eye, Play, Radio, RotateCcw } from "lucide-react";
import {
  restoreHubOrdenScheduledTestAction,
  runHubOrdenCronTestAction,
  scheduleHubOrdenAutoTestAction,
  toggleHubOrdenForceLiveAction,
} from "@/modules/wedding/actions/hub-orden";
import type { GuestHubDayTimelineEvent } from "@/modules/guest/queries/guest-hub-timeline";
import { MemHubDayTimeline } from "@/components/invitations/memories/mem-hub-day-timeline";
import { formatHubTimelineTime } from "@/lib/guest-hub/hub-orden";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import type { TimelineEventWithRelations } from "@/modules/wedding/queries/timeline";

const TEST_MINUTE_OPTIONS = [3, 5, 10] as const;

function mapAdminEvents(events: TimelineEventWithRelations[]): GuestHubDayTimelineEvent[] {
  return events.map((e) => ({
    id: e.id,
    title: e.title,
    timeLabel: formatHubTimelineTime(e.start_time),
    location: e.location?.trim() || null,
    description: e.description?.trim() || null,
    eventType: e.event_type ?? "other",
    iconKey: e.icon_key ?? null,
  }));
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "0:00";
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

type Props = {
  events: TimelineEventWithRelations[];
  initialForceLive: boolean;
  initialScheduledTest: HubOrdenScheduledTestState;
};

export function TimelineHubOrdenTools({
  events,
  initialForceLive,
  initialScheduledTest,
}: Props) {
  const [forceLive, setForceLive] = useState(initialForceLive);
  const [scheduledTest, setScheduledTest] = useState(initialScheduledTest);
  const [testMinutes, setTestMinutes] = useState<number>(5);
  const [now, setNow] = useState(() => Date.now());
  const [showPreview, setShowPreview] = useState(false);
  const [isPending, startTransition] = useTransition();

  const previewEvents = mapAdminEvents(events);

  useEffect(() => {
    if (!scheduledTest.active || !scheduledTest.scheduledAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [scheduledTest.active, scheduledTest.scheduledAt]);

  const scheduledTargetMs = useMemo(() => {
    if (!scheduledTest.scheduledAt) return null;
    const t = Date.parse(scheduledTest.scheduledAt);
    return Number.isFinite(t) ? t : null;
  }, [scheduledTest.scheduledAt]);

  const msUntilTest =
    scheduledTest.active && scheduledTargetMs != null
      ? Math.max(0, scheduledTargetMs - now)
      : null;

  const testPassed =
    scheduledTest.active && scheduledTargetMs != null && now >= scheduledTargetMs;

  function handleToggleForce() {
    const next = !forceLive;
    startTransition(async () => {
      const result = await toggleHubOrdenForceLiveAction(next);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setForceLive(next);
      toast.success(
        next
          ? "Orden del día forzado para invitados (prueba)."
          : "Contador restaurado para invitados."
      );
    });
  }

  function handleCronTest() {
    startTransition(async () => {
      const result = await runHubOrdenCronTestAction();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if ("cron" in result && result.cron.activated) {
        setForceLive(true);
        toast.success("Cron ejecutado: orden del día activado.");
      } else if ("cron" in result) {
        toast.message("Cron ejecutado", {
          description: result.cron.reason ?? "Sin cambios.",
        });
      }
    });
  }

  function handleScheduleTest() {
    startTransition(async () => {
      const result = await scheduleHubOrdenAutoTestAction(testMinutes);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if ("scheduled" in result) {
        setForceLive(false);
        setScheduledTest(result.state);
        toast.success(
          `Prueba programada en ${result.scheduled.minutes} min. Abre /invite en otra pestaña.`
        );
      }
    });
  }

  function handleRestoreTest() {
    startTransition(async () => {
      const result = await restoreHubOrdenScheduledTestAction();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setScheduledTest({
        active: false,
        scheduledAt: null,
        backupWeddingDate: null,
        backupCeremonyTime: null,
        backupEventId: null,
        backupEventDate: null,
        backupEventTime: null,
      });
      setForceLive(false);
      toast.success("Fecha y hora reales restauradas.");
    });
  }

  return (
    <>
      <div className="space-y-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-950">Hub invitados — Orden del día</p>
              <p className="mt-1 text-xs text-amber-900/80">
                Al terminar el contador, los invitados ven este timeline en la pestaña Orden.
                {forceLive && (
                  <span className="mt-1 block font-medium text-amber-950">
                    Modo prueba activo: invitados ven el orden ahora.
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                disabled={events.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100 disabled:opacity-40"
              >
                <Eye className="h-3.5 w-3.5" />
                Vista previa invitados
              </button>
              <button
                type="button"
                onClick={handleToggleForce}
                disabled={isPending}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                  forceLive
                    ? "border border-amber-400 bg-amber-200 text-amber-950"
                    : "border border-amber-300 bg-white text-amber-950 hover:bg-amber-100"
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                {forceLive ? "Quitar forzado" : "Forzar orden del día"}
              </button>
              <button
                type="button"
                onClick={handleCronTest}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Probar cron
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-sky-950">Prueba automática (contador real)</p>
              <p className="mt-1 text-xs text-sky-900/80">
                Ajusta temporalmente la fecha y hora de ceremonia para que el hub cambie solo al
                llegar el momento — sin forzar. Abre <strong>/invite</strong> en otra pestaña antes
                de programar.
              </p>
              {scheduledTest.active && scheduledTest.scheduledAt && (
                <div className="mt-3 rounded-lg border border-sky-200 bg-white/80 px-3 py-2 text-xs text-sky-950">
                  {testPassed ? (
                    <p className="font-medium">
                      Hora de prueba alcanzada — el hub debería mostrar &quot;Orden de la boda&quot;.
                      Restaura la fecha real cuando termines.
                    </p>
                  ) : (
                    <p>
                      <span className="font-medium">Activa</span> — cambio automático en{" "}
                      <span className="font-mono font-semibold">
                        {msUntilTest != null ? formatCountdown(msUntilTest) : "—"}
                      </span>
                      {" · "}
                      {new Date(scheduledTest.scheduledAt).toLocaleTimeString("es-PA", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  )}
                  {scheduledTest.backupWeddingDate && (
                    <p className="mt-1 text-sky-800/70">
                      Backup: {scheduledTest.backupWeddingDate}
                      {scheduledTest.backupCeremonyTime
                        ? ` · ${scheduledTest.backupCeremonyTime}`
                        : ""}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!scheduledTest.active && (
                <>
                  <label className="sr-only" htmlFor="hub-test-minutes">
                    Minutos hasta la prueba
                  </label>
                  <select
                    id="hub-test-minutes"
                    value={testMinutes}
                    onChange={(e) => setTestMinutes(Number(e.target.value))}
                    disabled={isPending}
                    className="rounded-lg border border-sky-300 bg-white px-2 py-1.5 text-xs text-sky-950"
                  >
                    {TEST_MINUTE_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        En {m} min
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleScheduleTest}
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-900 disabled:opacity-50"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Programar prueba
                  </button>
                </>
              )}
              {scheduledTest.active && (
                <button
                  type="button"
                  onClick={handleRestoreTest}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400 bg-white px-3 py-1.5 text-xs font-medium text-sky-950 hover:bg-sky-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restaurar fecha real
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {showPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="mem-anim mem-hub mx-auto flex max-h-[90vh] w-full max-w-[400px] flex-col overflow-hidden rounded-2xl shadow-2xl"
            style={{ backgroundColor: "var(--surface, #faf9f7)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200/80 px-4 py-3">
              <p className="text-sm font-semibold text-neutral-800">Vista invitado — Orden</p>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="text-lg leading-none text-neutral-400 hover:text-neutral-600"
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>
            <div className="overflow-y-auto px-2 py-4">
              <p
                className="mb-4 text-center text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: "var(--text-muted, #9ca3af)" }}
              >
                Orden de la boda
              </p>
              <MemHubDayTimeline events={previewEvents} preview />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
