"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  verticalListSortingStrategy, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  Camera, Car, Church, Clock, Crown, Diamond, Disc3, Flower2, Gift,
  GlassWater, Glasses, GripVertical, Heart, Lightbulb, Mic, MonitorPlay,
  Moon, Music, Music2, Pencil, Plus, Sparkles, Star, Sun,
  Trash2, Utensils, UtensilsCrossed, Wine,
  type LucideIcon,
} from "lucide-react";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import {
  createTimelineEventAction, updateTimelineEventAction,
  reorderTimelineEventsAction, deleteTimelineEventAction,
  createMusicTrackAction,
} from "@/modules/wedding/actions/timeline";
import type { WeddingVendor, WeddingMusicTrack, TimelineEventType } from "@/types/database";
import type { TimelineEventWithRelations } from "@/modules/wedding/queries/timeline";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import { TimelineHubOrdenTools } from "./timeline-hub-orden-tools";

// ─── Icon pool ────────────────────────────────────────────────────────────────

type PoolEntry = {
  iconKey: string;
  eventType: TimelineEventType;
  Icon: LucideIcon;
  label: string;
};

const ICON_POOL: PoolEntry[] = [
  { iconKey: "Church",          eventType: "ceremony",    Icon: Church,          label: "Iglesia" },
  { iconKey: "Heart",           eventType: "ceremony",    Icon: Heart,           label: "Votos" },
  { iconKey: "Diamond",         eventType: "ceremony",    Icon: Diamond,         label: "Anillos" },
  { iconKey: "Wine",            eventType: "cocktail",    Icon: Wine,            label: "Coctel" },
  { iconKey: "GlassWater",      eventType: "cocktail",    Icon: GlassWater,      label: "Brindis" },
  { iconKey: "Glasses",         eventType: "cocktail",    Icon: Glasses,         label: "Bienvenida" },
  { iconKey: "Music2",          eventType: "reception",   Icon: Music2,          label: "Vals" },
  { iconKey: "Utensils",        eventType: "dinner",      Icon: Utensils,        label: "Cena" },
  { iconKey: "UtensilsCrossed", eventType: "dinner",      Icon: UtensilsCrossed, label: "Banquete" },
  { iconKey: "Disc3",           eventType: "party",       Icon: Disc3,           label: "Fiesta" },
  { iconKey: "Moon",            eventType: "party",       Icon: Moon,            label: "Medianoche" },
  { iconKey: "Sparkles",        eventType: "preparation", Icon: Sparkles,        label: "Preparación" },
  { iconKey: "Sun",             eventType: "preparation", Icon: Sun,             label: "Mañana" },
  { iconKey: "Flower2",         eventType: "preparation", Icon: Flower2,         label: "Decoración" },
  { iconKey: "Camera",          eventType: "photo",       Icon: Camera,          label: "Foto" },
  { iconKey: "Car",             eventType: "transport",   Icon: Car,             label: "Traslado" },
  { iconKey: "Gift",            eventType: "other",       Icon: Gift,            label: "Regalo" },
  { iconKey: "Crown",           eventType: "vendor",      Icon: Crown,           label: "VIP" },
  { iconKey: "Clock",           eventType: "technical",   Icon: Clock,           label: "Horario" },
  { iconKey: "Star",            eventType: "other",       Icon: Star,            label: "Especial" },
];

const ICON_BY_KEY: Record<string, LucideIcon> = {
  Camera, Car, Church, Clock, Crown, Diamond, Disc3, Flower2, Gift,
  GlassWater, Glasses, Heart, Moon, Music2, Sparkles, Star, Sun,
  Utensils, UtensilsCrossed, Wine,
};

function iconKeyFromInitial(initial?: Partial<TimelineEventWithRelations>): string {
  if (initial?.icon_key) return initial.icon_key;
  const match = ICON_POOL.find((p) => p.eventType === initial?.event_type);
  return match?.iconKey ?? ICON_POOL[0].iconKey;
}

// ─── Event form (simplified) ───────────────────────────────────────────────

interface EventFormProps {
  weddingEventId?: string;
  initial?: Partial<TimelineEventWithRelations>;
  onClose: () => void;
  onSave: (fd: FormData, id?: string) => Promise<void>;
}

function EventForm({ weddingEventId, initial, onClose, onSave }: EventFormProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedKey, setSelectedKey] = useState<string>(iconKeyFromInitial(initial));
  const [previewTitle, setPreviewTitle] = useState(initial?.title ?? "");
  const [previewTime, setPreviewTime] = useState(initial?.start_time?.slice(0, 5) ?? "");

  const selected = ICON_POOL.find((p) => p.iconKey === selectedKey) ?? ICON_POOL[0];
  const SelectedIcon = selected.Icon;

  const inputCls =
    "w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-300 placeholder:text-neutral-400";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await onSave(fd, initial?.id);
      onClose();
    });
  }

  function formatTime(t: string) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    const ampm = h >= 12 ? "pm" : "am";
    const hour = h % 12 || 12;
    return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="tl-form-sheet bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">
            {initial?.id ? "Editar momento" : "Nuevo momento"}
          </h3>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 transition-colors"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto max-h-[85vh]">
          <div className="p-5 space-y-5">
            {weddingEventId && <input type="hidden" name="wedding_event_id" value={weddingEventId} />}
            <input type="hidden" name="event_type" value={selected.eventType} />
            <input type="hidden" name="icon_key" value={selected.iconKey} />
            <input type="hidden" name="cue_type" value="none" />
            {initial?.is_critical         && <input type="hidden" name="is_critical"         value="true" />}
            {initial?.requires_microphone && <input type="hidden" name="requires_microphone" value="true" />}
            {initial?.requires_lighting   && <input type="hidden" name="requires_lighting"   value="true" />}
            {initial?.requires_projector  && <input type="hidden" name="requires_projector"  value="true" />}
            {initial?.requires_music      && <input type="hidden" name="requires_music"      value="true" />}

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1.5">
                Nombre del momento
              </label>
              <input
                name="title"
                required
                defaultValue={initial?.title}
                placeholder="Ej: Entrada de la novia"
                className={inputCls}
                onChange={(e) => setPreviewTitle(e.target.value)}
              />
            </div>

            {/* Icon pool */}
            <div>
              <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-2">
                Icono
              </label>
              <div className="tl-icon-grid">
                {ICON_POOL.map((entry) => {
                  const EntryIcon = entry.Icon;
                  const isSelected = entry.iconKey === selectedKey;
                  return (
                    <button
                      key={entry.iconKey}
                      type="button"
                      className={`tl-icon-cell${isSelected ? " tl-icon-cell--selected" : ""}`}
                      onClick={() => setSelectedKey(entry.iconKey)}
                      title={entry.label}
                    >
                      <EntryIcon size={19} strokeWidth={1.5} />
                      <span className="tl-icon-cell__label">{entry.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time */}
            <div>
              <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1.5">
                Hora
              </label>
              <input
                name="start_time"
                type="time"
                defaultValue={initial?.start_time ?? ""}
                className={inputCls}
                onChange={(e) => setPreviewTime(e.target.value)}
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1.5">
                Notas (opcional)
              </label>
              <textarea
                name="notes"
                rows={2}
                defaultValue={initial?.notes ?? ""}
                placeholder="Detalles para el equipo…"
                className={inputCls}
              />
            </div>

            {/* Live preview */}
            <div>
              <label className="block text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-2">
                Vista previa
              </label>
              <div className="tl-preview">
                <div className="tl-preview__rail" aria-hidden />
                <div className="tl-preview__side tl-preview__side--l">
                  <span className="tl-preview__icon tl-preview__icon--pulse">
                    <SelectedIcon size={19} strokeWidth={1.4} />
                  </span>
                </div>
                <div className="tl-preview__dot-wrap" aria-hidden>
                  <span className="tl-preview__dot" />
                </div>
                <div className="tl-preview__side tl-preview__side--r">
                  <div className="tl-preview__text">
                    {previewTime && <p className="tl-preview__time">{formatTime(previewTime)}</p>}
                    <p className="tl-preview__title">
                      {previewTitle || <span style={{ opacity: 0.3 }}>Nombre del momento</span>}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-neutral-100 bg-white sticky bottom-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm text-neutral-600 hover:bg-neutral-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-5 py-2 rounded-xl text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50 transition-colors"
            >
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Sortable row ─────────────────────────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  preparation: "bg-violet-50 text-violet-600", ceremony: "bg-amber-50 text-amber-700",
  cocktail: "bg-orange-50 text-orange-600",    reception: "bg-green-50 text-green-700",
  dinner: "bg-teal-50 text-teal-700",          party: "bg-pink-50 text-pink-600",
  photo: "bg-blue-50 text-blue-600",           video: "bg-indigo-50 text-indigo-600",
  transport: "bg-neutral-100 text-neutral-500", vendor: "bg-slate-100 text-slate-500",
  technical: "bg-gray-100 text-gray-500",      other: "bg-neutral-50 text-neutral-400",
};

interface SortableRowProps {
  event: TimelineEventWithRelations;
  onEdit: () => void;
  onDelete: () => void;
  isPending: boolean;
}

function SortableRow({ event, onEdit, onDelete, isPending }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: event.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const RowIcon =
    (event.icon_key ? ICON_BY_KEY[event.icon_key] : null) ??
    ICON_BY_KEY[event.event_type] ??
    Clock;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="tl-row group flex items-start gap-3 px-4 py-3.5 border-b border-neutral-50 bg-white"
    >
      <button
        {...attributes}
        {...listeners}
        className="mt-1 cursor-grab text-neutral-300 hover:text-neutral-500 shrink-0"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Animated icon badge */}
      <span className={`tl-row__icon-badge shrink-0 mt-0.5 ${TYPE_COLORS[event.event_type] ?? TYPE_COLORS.other}`}>
        <RowIcon size={13} strokeWidth={1.8} />
      </span>

      <div className="flex-1 min-w-0 space-y-0.5">
        <p className="text-sm font-medium text-neutral-800 leading-snug">{event.title}</p>
        <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-neutral-400">
          {event.start_time && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {event.start_time.slice(0, 5)}
            </span>
          )}
          {event.location && <span>{event.location}</span>}
          {event.is_critical && (
            <span className="text-red-500 flex items-center gap-1">
              <AlertTriangle className="h-2.5 w-2.5" />Crítico
            </span>
          )}
          {event.music_track && (
            <span className="flex items-center gap-1 text-emerald-600">
              <Music className="h-3 w-3" />{event.music_track.title}
            </span>
          )}
          {event.requires_microphone && <Mic className="h-3 w-3" />}
          {event.requires_lighting && <Lightbulb className="h-3 w-3 text-amber-400" />}
          {event.requires_projector && <MonitorPlay className="h-3 w-3 text-blue-400" />}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <button
          onClick={onEdit}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={onDelete}
          disabled={isPending}
          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ─── Main ──────────────────────────────────────────────────────────────────────

interface Props {
  events: TimelineEventWithRelations[];
  vendors: WeddingVendor[];
  tracks: WeddingMusicTrack[];
  stats: {
    total: number;
    critical: number;
    withoutResponsible: number;
    withoutMusic: number;
    withoutLocation: number;
  };
  hubOrdenForceLive?: boolean;
  hubOrdenScheduledTest?: HubOrdenScheduledTestState;
  weddingEventId?: string;
}

export function TimelineClient({
  events: initialEvents,
  tracks: initialTracks,
  stats,
  hubOrdenForceLive = false,
  hubOrdenScheduledTest,
  weddingEventId,
}: Props) {
  const [events, setEvents] = useState(initialEvents);
  const [showForm, setShowForm] = useState(false);
  const [editEvent, setEditEvent] = useState<TimelineEventWithRelations | null>(null);
  const [showTrackForm, setShowTrackForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  // tracks kept in state for music form display
  const [, setTracks] = useState(initialTracks);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function handleSave(fd: FormData, id?: string) {
    const result = id
      ? await updateTimelineEventAction(id, fd)
      : await createTimelineEventAction(fd);
    if ("error" in result) toast.error(result.error);
    else toast.success(id ? "Momento actualizado." : "Momento creado.");
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar este momento?")) return;
    startTransition(async () => {
      const result = await deleteTimelineEventAction(id);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Momento eliminado.");
        setEvents((prev) => prev.filter((e) => e.id !== id));
      }
    });
  }

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = events.findIndex((ev) => ev.id === active.id);
    const newIndex = events.findIndex((ev) => ev.id === over.id);
    const reordered = arrayMove(events, oldIndex, newIndex);
    setEvents(reordered);
    startTransition(async () => {
      const result = await reorderTimelineEventsAction(reordered.map((ev) => ev.id));
      if ("error" in result) toast.error(result.error);
    });
  }

  const inputCls =
    "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  return (
    <div className="space-y-6">
      <TimelineHubOrdenTools
        events={events}
        initialForceLive={hubOrdenForceLive}
        initialScheduledTest={hubOrdenScheduledTest ?? { active: false, scheduledAt: null, backupWeddingDate: null, backupCeremonyTime: null, backupEventId: null, backupEventDate: null, backupEventTime: null }}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total momentos" value={stats.total} icon={Clock} />
        <KpiCard label="Críticos" value={stats.critical} icon={AlertTriangle} variant={stats.critical > 0 ? "danger" : "default"} />
        <KpiCard label="Sin responsable" value={stats.withoutResponsible} icon={AlertTriangle} variant={stats.withoutResponsible > 0 ? "warning" : "default"} />
        <KpiCard label="Sin música (req.)" value={stats.withoutMusic} icon={Music} variant={stats.withoutMusic > 0 ? "warning" : "default"} />
      </div>

      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">
            Orden del día ({events.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowTrackForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-neutral-600 text-xs font-medium hover:bg-neutral-50 transition-colors"
            >
              <Music className="h-3.5 w-3.5" /> Agregar canción
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Nuevo momento
            </button>
          </div>
        </div>

        {events.length === 0 ? (
          <EmptyState icon={Clock} title="Sin momentos" description="Agrega el primer momento del día de la boda." />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={events.map((e) => e.id)} strategy={verticalListSortingStrategy}>
              {events.map((event) => (
                <SortableRow
                  key={event.id}
                  event={event}
                  onEdit={() => setEditEvent(event)}
                  onDelete={() => handleDelete(event.id)}
                  isPending={isPending}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Event form */}
      {(showForm || editEvent) && (
        <EventForm
          weddingEventId={weddingEventId}
          initial={editEvent ?? undefined}
          onClose={() => { setShowForm(false); setEditEvent(null); }}
          onSave={handleSave}
        />
      )}

      {/* Music track form */}
      {showTrackForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowTrackForm(false)}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
              <h3 className="text-sm font-semibold text-neutral-800">Nueva canción</h3>
              <button
                onClick={() => setShowTrackForm(false)}
                className="text-neutral-400 hover:text-neutral-600 text-lg leading-none"
              >
                ×
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const result = await createMusicTrackAction(new FormData(e.currentTarget));
                if ("error" in result) toast.error(result.error);
                else {
                  toast.success("Canción agregada.");
                  setTracks((prev) => [...prev]);
                  setShowTrackForm(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Título *</label>
                <input name="title" required className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Artista</label>
                <input name="artist" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Uso</label>
                <select name="usage_context" className={inputCls}>
                  <option value="bride_entrance">Entrada novia</option>
                  <option value="groom_entrance">Entrada novio</option>
                  <option value="first_dance">Primer baile</option>
                  <option value="party">Fiesta</option>
                  <option value="dinner">Cena</option>
                  <option value="background">Fondo</option>
                  <option value="other">Otro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Spotify URL</label>
                <input name="spotify_url" className={inputCls} placeholder="https://open.spotify.com/…" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTrackForm(false)}
                  className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
