"use client";

import { useState, useEffect, useTransition } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { upsertDayEventStatusAction, resetAllDayStatusAction } from "@/modules/wedding/actions/day-control";
import { StatusBadge } from "../shared/status-badge";
import type { DayControlRow } from "@/modules/wedding/queries/day-control";
import type { WeddingDayEventStatus, DayEventStatus } from "@/types/database";
import {
  Clock, CheckCircle2, AlertTriangle, SkipForward,
  Play, RotateCcw, MessageCircle, Music, Mic, Lightbulb,
} from "lucide-react";

function fmtTime(t: string | null | undefined) {
  if (!t) return "";
  // If it's a timestamptz
  if (t.includes("T") || t.includes(" ")) return new Date(t).toLocaleTimeString("es-PA", { hour: "2-digit", minute: "2-digit" });
  // If it's a time string hh:mm:ss
  return t.slice(0, 5);
}

function getNow() {
  return new Date().toISOString();
}

const STATUS_ACTIONS: { status: DayEventStatus; label: string; icon: React.ElementType; cls: string }[] = [
  { status: "active",    label: "Iniciar",    icon: Play,          cls: "bg-blue-600 text-white hover:bg-blue-700" },
  { status: "completed", label: "Completar",  icon: CheckCircle2,  cls: "bg-emerald-600 text-white hover:bg-emerald-700" },
  { status: "delayed",   label: "Retraso",    icon: AlertTriangle, cls: "bg-orange-500 text-white hover:bg-orange-600" },
  { status: "skipped",   label: "Omitir",     icon: SkipForward,   cls: "bg-neutral-400 text-white hover:bg-neutral-500" },
];

const STATUS_BORDER: Record<DayEventStatus, string> = {
  pending:   "border-neutral-200",
  active:    "border-blue-400 bg-blue-50/50 ring-2 ring-blue-200",
  completed: "border-emerald-300 bg-emerald-50/30",
  delayed:   "border-orange-400 bg-orange-50/50",
  skipped:   "border-neutral-200 opacity-60",
};

interface Props {
  rows: DayControlRow[];
}

export function DayControlClient({ rows: initialRows }: Props) {
  const [rows, setRows] = useState(initialRows);
  const [isPending, startTransition] = useTransition();
  const [delayMinutes, setDelayMinutes] = useState<Record<string, number>>({});

  // Real-time subscription via Supabase Realtime
  useEffect(() => {
    const supabase = createClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const channel = (supabase.channel("day-control-realtime") as any)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "wedding_day_event_status",
        },
        (payload: { new: WeddingDayEventStatus }) => {
          const newStatus = payload.new;
          setRows((prev) =>
            prev.map((row) =>
              row.id === newStatus.timeline_event_id
                ? { ...row, day_status: newStatus }
                : row
            )
          );
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  function handleStatusChange(row: DayControlRow, status: DayEventStatus) {
    const mins = delayMinutes[row.id] ?? 0;
    startTransition(async () => {
      const result = await upsertDayEventStatusAction(row.id, {
        status,
        actual_start_time: status === "active" ? getNow() : row.day_status?.actual_start_time ?? null,
        actual_end_time: status === "completed" ? getNow() : null,
        delay_minutes: status === "delayed" ? mins : 0,
        notes: row.day_status?.notes ?? undefined,
      });
      if ("error" in result) toast.error(result.error);
      else {
        toast.success(`${row.title} — ${status}`);
        setRows((prev) => prev.map((r) => r.id === row.id ? { ...r, day_status: { ...r.day_status!, status, updated_at: getNow() } as WeddingDayEventStatus } : r));
      }
    });
  }

  function handleReset() {
    if (!confirm("¿Resetear todos los estados del día?")) return;
    startTransition(async () => {
      const result = await resetAllDayStatusAction();
      if ("error" in result) toast.error(result.error);
      else { toast.success("Estados reseteados."); setRows((prev) => prev.map((r) => ({ ...r, day_status: null }))); }
    });
  }

  const currentStatus = (row: DayControlRow): DayEventStatus => row.day_status?.status ?? "pending";

  const stats = {
    pending:   rows.filter((r) => currentStatus(r) === "pending").length,
    active:    rows.filter((r) => currentStatus(r) === "active").length,
    completed: rows.filter((r) => currentStatus(r) === "completed").length,
    delayed:   rows.filter((r) => currentStatus(r) === "delayed").length,
  };

  return (
    <div className="space-y-6">
      {/* Status bar */}
      <div className="grid grid-cols-4 gap-3">
        {Object.entries(stats).map(([s, count]) => {
          const colors: Record<string, string> = { pending: "bg-neutral-100 text-neutral-600", active: "bg-blue-100 text-blue-700", completed: "bg-emerald-100 text-emerald-700", delayed: "bg-orange-100 text-orange-700" };
          const labels: Record<string, string> = { pending: "Pendientes", active: "Activos", completed: "Completados", delayed: "Retrasados" };
          return (
            <div key={s} className={`rounded-xl p-4 text-center ${colors[s]}`}>
              <p className="text-2xl font-bold tabular-nums">{count}</p>
              <p className="text-[11px] font-medium mt-0.5">{labels[s]}</p>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Sincronización en tiempo real
        </div>
        <button onClick={handleReset} disabled={isPending} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-neutral-500 text-xs hover:bg-neutral-50">
          <RotateCcw className="h-3.5 w-3.5" /> Resetear todo
        </button>
      </div>

      {/* Event cards */}
      <div className="space-y-3">
        {rows.map((row) => {
          const status = currentStatus(row);
          const borderCls = STATUS_BORDER[status];
          return (
            <div key={row.id} className={`bg-white rounded-xl border transition-all duration-300 ${borderCls}`}>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <StatusBadge status={status} size="xs" />
                      {row.is_critical && <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded-full">CRÍTICO</span>}
                      {row.start_time && <span className="text-xs text-neutral-400 flex items-center gap-1"><Clock className="h-3 w-3" />{fmtTime(row.start_time)}</span>}
                      {row.day_status?.actual_start_time && status === "active" && (
                        <span className="text-xs text-blue-600 flex items-center gap-1"><Play className="h-3 w-3" />Inició {fmtTime(row.day_status.actual_start_time)}</span>
                      )}
                      {row.day_status?.actual_end_time && status === "completed" && (
                        <span className="text-xs text-emerald-600 flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />Terminó {fmtTime(row.day_status.actual_end_time)}</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-neutral-800">{row.title}</p>
                    <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                      {row.location && <span className="text-xs text-neutral-400">{row.location}</span>}
                      {row.responsible_person && <span className="text-xs text-neutral-400">@{row.responsible_person}</span>}
                      {row.music_track && <span className="text-xs text-emerald-600 flex items-center gap-1"><Music className="h-3 w-3" />{row.music_track.title}</span>}
                      {row.requires_microphone && <Mic className="h-3.5 w-3.5 text-neutral-400" />}
                      {row.requires_lighting && <Lightbulb className="h-3.5 w-3.5 text-amber-400" />}
                      {row.vendor && (
                        <span className="text-xs text-neutral-400">{row.vendor.name}</span>
                      )}
                    </div>
                    {row.day_status?.delay_minutes && row.day_status.delay_minutes > 0 && (
                      <p className="text-xs text-orange-600 mt-1">+{row.day_status.delay_minutes} min de retraso</p>
                    )}
                  </div>

                  {/* WhatsApp quick contact for vendor */}
                  {row.vendor && (
                    <div className="shrink-0">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`Hola, el momento "${row.title}" ${status === "active" ? "está iniciando ahora" : status === "delayed" ? `está retrasado ${delayMinutes[row.id] ?? 0} min` : status === "completed" ? "ya terminó" : "está próximo"}`)}`}
                        target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3 w-3" /> WA
                      </a>
                    </div>
                  )}
                </div>

                {/* Delay input if delayed status pending */}
                {status === "pending" && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
                    <span>Retraso (min):</span>
                    <input
                      type="number" min="0" step="5"
                      value={delayMinutes[row.id] ?? 0}
                      onChange={(e) => setDelayMinutes((prev) => ({ ...prev, [row.id]: parseInt(e.target.value) || 0 }))}
                      className="w-16 h-7 rounded border border-neutral-200 px-2 text-xs focus:outline-none"
                    />
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  {STATUS_ACTIONS.map(({ status: s, label, icon: Icon, cls }) => (
                    <button
                      key={s}
                      onClick={() => handleStatusChange(row, s)}
                      disabled={isPending || status === s}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 ${status === s ? "opacity-40 cursor-not-allowed" : cls}`}
                    >
                      <Icon className="h-3.5 w-3.5" /> {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
