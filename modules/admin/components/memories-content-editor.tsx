"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type HTMLAttributes, type ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDown, GripVertical, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertContentAction } from "@/modules/admin/actions/content";
import { upsertEventContentAction } from "@/modules/admin/actions/event-content";
import { MenuOptionsEditor } from "@/modules/admin/components/menu-options-editor";
import type { WeddingMenuCatalog } from "@/lib/menu/types";
import {
  logAudioHydration,
  logAudioReset,
  logAudioSave,
  logAudioState,
} from "@/lib/admin/debug-audio-upload";
import type { InvitationContent } from "@/modules/invitation/queries";
import {
  createInitialAudioDraftsState,
  resolveEffectiveAudioValue,
  resolveServerAudioUrl,
  type AudioDraftsState,
  type AudioLane,
} from "@/lib/invitation/resolve-effective-audio-value";
import {
  getEditorFieldsForTab,
  getPersistedKeysForTypeSlug,
  INVITATION_CONTENT_FIELDS,
  type InvitationFieldDef,
} from "@/modules/invitations/content-schema";
import { cn } from "@/lib/utils";
import { VenueMapPicker } from "./venue-map-picker";
import { CoverImageUpload } from "./cover-image-upload";
import { AudioUploadField } from "./audio-upload-field";
import { GuestExperienceEditor } from "./guest-experience-editor";
import { MemoriesPhotosSlotManager } from "./memories-photos-slot-manager";
import {
  stringifyGxJson,
  type GxDressPaletteSwatch,
} from "@/lib/invitation/guest-experience-schema";
import type { InvitationPhoto } from "@/types/database";
import {
  buildMemoriesSectionVisibilityContextFromPhotos,
  resolveEditorSectionToggleState,
  splitMemoriesSectionVisibilityForSave,
  stringifyMemoriesSectionsJson,
  type MemoriesSectionId,
} from "@/lib/invitation/memories-section-visibility";
import {
  HUB_ONLY_MEMORIES_SECTION_IDS,
  resolveMemoriesSectionOrder,
  stringifyMemoriesSectionOrderJson,
} from "@/lib/invitation/memories-section-order";
import { overlayEventContent, weddingKindRowsForEventSlug } from "@/lib/wedding-events/event-content";
import { mergeEventPhotosBySection } from "@/lib/invitation/memories-photos";
import {
  normalizeInvitationContent,
  type WeddingContentRow,
} from "@/lib/invitation/normalize-invitation-content";
import { getFieldFontRole } from "@/lib/invitation/field-typography";
import { InvitationFieldFontControl } from "@/modules/admin/components/invitation-field-font-control";

const TYPE_SLUG = "invitation_type_a";

const TEXTAREA_KEYS = new Set([
  "gift_note",
  "memories_love_message",
  "memories_parents_heading",
  "memories_rsvp_success_confirmed",
  "memories_rsvp_success_declined",
  "memories_hub_seating_intro",
  "memories_hub_seating_pending",
  "itinerary",
  "memories_music_lede",
  "dress_code_description",
  "reception_venue",
]);

const COUNTDOWN_EVENT_KEYS = ["couple_names", "wedding_date", "music_enabled"] as const;

function stringMapToRows(map: Record<string, string>): WeddingContentRow[] {
  return Object.entries(map).map(([key, value]) => ({ key, value }));
}

function eventOverlayString(
  key: string,
  eventOverlay: Record<string, string>,
  fallback: string,
  weddingEventId?: string
): string {
  if (weddingEventId) {
    const overlay = eventOverlay[key];
    if (overlay !== undefined && overlay !== "") return overlay;
  }
  return fallback;
}

function getPersistedAudioKeys(): string[] {
  const persisted = new Set(getPersistedKeysForTypeSlug(TYPE_SLUG));
  const keys = INVITATION_CONTENT_FIELDS.filter(
    (f) => f.type === "audio" && persisted.has(f.key)
  ).map((f) => f.key);
  return [...keys, "main_audio_file_url", "reception_audio_url", "party_audio_file_url"];
}

function cmsFieldStringValue(
  field: InvitationFieldDef,
  content: InvitationContent,
  mergedStringMap: Record<string, string>,
  eventOverlay: Record<string, string>,
  weddingEventId?: string
): string {
  const k = field.key;
  if (weddingEventId) {
    const overlay = eventOverlay[k];
    if (overlay !== undefined && overlay !== "") return overlay;
  }
  const raw = mergedStringMap[k];
  if (raw !== undefined) return raw;
  if (field.type === "number") {
    if (k === "audio_fade_duration_ms") return String(content.audio_fade_duration_ms);
    if (k === "audio_start_volume") return String(content.audio_start_volume);
    if (k === "audio_party_volume") return String(content.audio_party_volume);
  }
  if (field.defaultValue) return field.defaultValue;
  return "";
}

function mergedPick(
  mergedStringMap: Record<string, string>,
  eventOverlay: Record<string, string>,
  key: string,
  weddingEventId?: string
): string {
  if (weddingEventId) {
    const eventVal = eventOverlay[key];
    if (eventVal !== undefined && eventVal !== null) {
      if (key.endsWith("_enabled")) return eventVal;
      if (eventVal.trim() !== "") return eventVal;
    }
    return mergedStringMap[key] ?? "";
  }
  return mergedStringMap[key] ?? "";
}

function audioLaneForFieldKey(fieldKey: string): AudioLane | null {
  if (fieldKey === "audio_url") return "main";
  if (fieldKey === "reception_audio_url") return "party";
  return null;
}

function fieldByKey(key: string): InvitationFieldDef | undefined {
  return INVITATION_CONTENT_FIELDS.find((f) => f.key === key);
}

function MemoriesSection({
  title,
  description,
  defaultOpen = false,
  sectionId,
  showOnInvite = true,
  visibilityChecked,
  onVisibilityChange,
  visibilityDisabled,
  dragHandleProps,
  isDragging,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  sectionId?: MemoriesSectionId;
  /** When false, toggle only affects CMS (hub, menú, etc.). */
  showOnInvite?: boolean;
  visibilityChecked?: boolean;
  onVisibilityChange?: (checked: boolean) => void;
  visibilityDisabled?: boolean;
  dragHandleProps?: {
    ref: (node: HTMLElement | null) => void;
    attributes: React.HTMLAttributes<HTMLButtonElement>;
    listeners: ReturnType<typeof useSortable>["listeners"];
  };
  isDragging?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className={cn(
        "rounded-xl border border-neutral-200 bg-white overflow-hidden",
        isDragging && "opacity-60 shadow-lg ring-2 ring-primary/20"
      )}
    >
      <div className="flex w-full items-start gap-2 px-4 py-3 hover:bg-neutral-50 transition-colors">
        {dragHandleProps && (
          <button
            type="button"
            ref={dragHandleProps.ref}
            className="mt-0.5 shrink-0 cursor-grab touch-none rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 active:cursor-grabbing"
            aria-label="Arrastrar para reordenar"
            {...dragHandleProps.attributes}
            {...dragHandleProps.listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-start justify-between gap-3 text-left"
        >
          <div>
            <p className="text-sm font-semibold text-neutral-900">{title}</p>
            {description && (
              <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">{description}</p>
            )}
            {sectionId && showOnInvite === false && (
              <p className="text-[10px] text-neutral-400 mt-1 uppercase tracking-wide">
                Solo panel / hub — no bloque de invitación
              </p>
            )}
          </div>
          <ChevronDown
            className={cn(
              "h-5 w-5 shrink-0 text-neutral-400 transition-transform mt-0.5",
              open && "rotate-180"
            )}
          />
        </button>
        {sectionId && visibilityChecked !== undefined && onVisibilityChange && (
          <div className="shrink-0 pt-0.5" onClick={(e) => e.stopPropagation()}>
            <ArrivalVisibilityToggle
              name={`mem_sec_toggle_${sectionId}`}
              defaultChecked={visibilityChecked}
              onCheckedChange={onVisibilityChange}
              disabled={visibilityDisabled}
            />
          </div>
        )}
      </div>
      {open ? (
        <div className="border-t border-neutral-100 px-4 py-4 space-y-4">{children}</div>
      ) : (
        <div className="sr-only" aria-hidden>
          {children}
        </div>
      )}
    </div>
  );
}

function SortableMemoriesSection({
  id,
  ...props
}: {
  id: MemoriesSectionId;
  title: string;
  description?: string;
  defaultOpen?: boolean;
  sectionId?: MemoriesSectionId;
  showOnInvite?: boolean;
  visibilityChecked?: boolean;
  onVisibilityChange?: (checked: boolean) => void;
  visibilityDisabled?: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <MemoriesSection
        {...props}
        sectionId={props.sectionId ?? id}
        isDragging={isDragging}
        dragHandleProps={{
          ref: setActivatorNodeRef,
          attributes: attributes as HTMLAttributes<HTMLButtonElement>,
          listeners,
        }}
      />
    </div>
  );
}

const SECTION_EDITOR_LABELS: Record<
  MemoriesSectionId,
  { label: string; description: string; showOnInvite?: boolean; defaultOpen?: boolean }
> = {
  hero: {
    label: "Hero y portada",
    description: "Titular pequeño, imagen de portada y carrusel de fotos.",
    defaultOpen: true,
  },
  countdown: {
    label: "Countdown",
    description: "Nombres, fecha del countdown y música para este evento. Vacío = hereda de Ajustes.",
  },
  date: {
    label: "Fecha",
    description: "Texto decorativo bajo el countdown.",
  },
  love_parents: {
    label: "Historia y padres",
    description:
      "Religiosa: mensaje narrativo (`memories_love_message`) y padres. Civil: escribe la historia en «título de padres»; solo se muestra ese texto y los nombres.",
  },
  ceremony: {
    label: "Ceremonia",
    description: "Hora, lugar y mapa. Los cambios aquí aplican a este evento.",
  },
  arrival: {
    label: "Llegada y estacionamiento",
    description: "Cada bloque solo aparece si tiene texto (o imagen) y el interruptor está activo.",
  },
  torn_a: {
    label: "Foto decorativa A",
    description: "Aparece después de Ceremonia / Fiesta en la invitación.",
  },
  palette: {
    label: "Paleta de vestimenta",
    description: "Descripción y colores inspiración (solo religiosa).",
  },
  itinerary: {
    label: "Itinerario",
    description: "Texto libre; bloques estructurados en Experiencia invitado.",
  },
  torn_b: {
    label: "Foto decorativa B",
    description: "Aparece después del itinerario, antes del regalo.",
  },
  gift: {
    label: "Regalo",
    description: "Lluvia de sobres y QR opcional.",
  },
  rsvp: {
    label: "RSVP",
    description: "Fecha límite (arriba), mensajes de éxito y fotos del bloque RSVP.",
  },
  party: {
    label: "Fiesta",
    description: "Bloque de fiesta (plantilla B).",
  },
  menu: {
    label: "Menú del banquete",
    description: "Dos opciones por curso para menú estándar y vegetariano.",
    showOnInvite: false,
  },
  hub_seating: {
    label: "Hub invitado — Tu mesa",
    description:
      "Textos de la pestaña «Mesa» (invitados confirmados). Placeholders: {nombre}, {mesa}, {mesa_numero}, {asiento}, {grupo}.",
    showOnInvite: false,
  },
  music: {
    label: "Música",
    description:
      "Texto de invitación sobre el reproductor, pistas principal y fiesta, volúmenes y crossfade.",
  },
  guest_experience: {
    label: "Experiencia invitado",
    description: "Hoteles, llegada, notas contextuales.",
    showOnInvite: false,
  },
};

function MemoriesPaletteEditor({
  content,
  mergedStringMap,
}: {
  content: InvitationContent;
  mergedStringMap: Record<string, string>;
}) {
  const initial =
    content.dress_code_palette?.length > 0
      ? content.dress_code_palette
      : [
          { hex: "#6E1F2E", label: "Vino" },
          { hex: "#4F3B2B", label: "Café" },
          { hex: "#5C6A4E", label: "Olivo" },
          { hex: "#6E8543", label: "Verde" },
          { hex: "#98A589", label: "Sage" },
          { hex: "#C68B6F", label: "Terracota" },
          { hex: "#D9C4B1", label: "Arena" },
          { hex: "#CBC3C0", label: "Taupe" },
        ];
  const [palette, setPalette] = useState<GxDressPaletteSwatch[]>(initial);

  return (
    <div className="space-y-4">
      <input
        type="hidden"
        name="dress_code_palette_json"
        value={stringifyGxJson(palette)}
        readOnly
      />
      <div className="space-y-1.5">
        <Label htmlFor="dress_code_description">Descripción de la paleta</Label>
        <Textarea
          id="dress_code_description"
          name="dress_code_description"
          defaultValue={
            mergedStringMap["dress_code_description"] ?? content.dress_code_description
          }
          rows={4}
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Colores (swatches)</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPalette((p) => [...p, { hex: "#888888", label: "" }])}
          >
            <Plus className="h-3 w-3 mr-1" />
            Añadir
          </Button>
        </div>
        <div className="flex flex-wrap gap-3">
          {palette.map((s, i) => (
            <div key={i} className="flex items-center gap-2 rounded-lg border border-neutral-200 p-2">
              <input
                type="color"
                value={s.hex}
                onChange={(e) =>
                  setPalette((p) =>
                    p.map((row, j) => (j === i ? { ...row, hex: e.target.value } : row))
                  )
                }
                className="h-8 w-8 cursor-pointer rounded border-0"
              />
              <Input
                value={s.label ?? ""}
                onChange={(e) =>
                  setPalette((p) =>
                    p.map((row, j) => (j === i ? { ...row, label: e.target.value } : row))
                  )
                }
                placeholder="Etiqueta"
                className="h-8 w-24 text-xs"
              />
              <button
                type="button"
                onClick={() => setPalette((p) => p.filter((_, j) => j !== i))}
                className="text-neutral-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface MemoriesContentEditorProps {
  content: InvitationContent;
  mergedStringMap: Record<string, string>;
  photos: InvitationPhoto[];
  /** Per-event photos (wedding_event_photos). Used only when weddingEventId is set. */
  eventPhotos?: InvitationPhoto[];
  weddingEventId?: string;
  eventContentInitial?: Record<string, string>;
  eventSlug?: string;
  menuCatalog?: WeddingMenuCatalog;
}

export function MemoriesContentEditor({
  content,
  mergedStringMap,
  photos,
  eventPhotos = [],
  weddingEventId,
  eventContentInitial = {},
  eventSlug,
  menuCatalog,
}: MemoriesContentEditorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [audioDrafts, setAudioDrafts] = useState<AudioDraftsState>(createInitialAudioDraftsState);

  // ── Modelo de contenido EFECTIVO ───────────────────────────────────────────
  // En páginas de evento (civil / religiosa) todos los subcomponentes deben ver
  // el contenido overlayado por evento (global → evento), no el global crudo.
  // En la página global se usa el contenido global tal cual.
  const effectiveContent = useMemo(() => {
    if (!weddingEventId) return content;
    const eventRows = [
      ...stringMapToRows(eventContentInitial),
      ...(eventSlug ? weddingKindRowsForEventSlug(eventSlug) : []),
    ];
    const overlaid = overlayEventContent(stringMapToRows(mergedStringMap), eventRows);
    return normalizeInvitationContent(overlaid, [], photos).content;
  }, [content, mergedStringMap, eventContentInitial, weddingEventId, eventSlug, photos]);

  const effectiveStringMap = useMemo(() => {
    if (!weddingEventId) return mergedStringMap;
    const overlaid = overlayEventContent(
      stringMapToRows(mergedStringMap),
      stringMapToRows(eventContentInitial)
    );
    return Object.fromEntries(overlaid.map((r) => [r.key, r.value ?? ""]));
  }, [mergedStringMap, eventContentInitial, weddingEventId, photos]);

  // Fotos editables en slot managers: en página de evento solo las del evento
  // (no mezclar con globales — evita confusión y pérdida de subidas múltiples).
  const slotPhotos = useMemo(
    () => (weddingEventId ? eventPhotos : photos),
    [weddingEventId, photos, eventPhotos]
  );

  const inheritedSlotPhotos = useMemo(
    () => (weddingEventId ? photos : []),
    [weddingEventId, photos]
  );

  const eventPhotoIdSet = useMemo(
    () => new Set(eventPhotos.map((p) => p.id)),
    [eventPhotos]
  );

  // Fotos efectivas para inferir visibilidad y portada: en página de evento se
  // mezclan las del evento con las globales como fallback por slot.
  const previewPhotos = useMemo(
    () => (weddingEventId ? mergeEventPhotosBySection(photos, eventPhotos) : photos),
    [weddingEventId, photos, eventPhotos]
  );

  const serverMainResolved = resolveServerAudioUrl("main", effectiveContent, effectiveStringMap);
  const serverPartyResolved = resolveServerAudioUrl("party", effectiveContent, effectiveStringMap);
  const mainServerRef = useRef<string | null>(null);
  const partyServerRef = useRef<string | null>(null);

  useEffect(() => {
    if (mainServerRef.current === null) {
      mainServerRef.current = serverMainResolved;
      logAudioHydration("init main server URL", { typeSlug: TYPE_SLUG, serverMainLen: serverMainResolved.length });
      return;
    }
    if (mainServerRef.current !== serverMainResolved) {
      logAudioReset({ lane: "main", prevLen: mainServerRef.current.length, nextLen: serverMainResolved.length, typeSlug: TYPE_SLUG });
      mainServerRef.current = serverMainResolved;
      setAudioDrafts((prev) => ({ ...prev, main: { currentUrl: null, dirty: false } }));
    }
  }, [serverMainResolved]);

  useEffect(() => {
    if (partyServerRef.current === null) {
      partyServerRef.current = serverPartyResolved;
      logAudioHydration("init party server URL", { typeSlug: TYPE_SLUG, serverPartyLen: serverPartyResolved.length });
      return;
    }
    if (partyServerRef.current !== serverPartyResolved) {
      logAudioReset({ lane: "party", prevLen: partyServerRef.current.length, nextLen: serverPartyResolved.length, typeSlug: TYPE_SLUG });
      partyServerRef.current = serverPartyResolved;
      setAudioDrafts((prev) => ({ ...prev, party: { currentUrl: null, dirty: false } }));
    }
  }, [serverPartyResolved]);

  const musicFields = getEditorFieldsForTab("music", TYPE_SLUG);
  const effectiveWeddingKind =
    eventSlug === "civil"
      ? "civil"
      : eventSlug === "religious"
        ? "religiosa"
        : weddingEventId
          ? eventContentInitial["wedding_kind"] || mergedStringMap["wedding_kind"] || "religiosa"
          : mergedStringMap["wedding_kind"] || "religiosa";
  const showLoveSection = effectiveWeddingKind !== "civil";
  const eventLabel = eventSlug === "civil" ? "Civil" : eventSlug === "religious" ? "Religiosa" : "evento";

  const visibilityCtx = useMemo(
    () => buildMemoriesSectionVisibilityContextFromPhotos(effectiveContent, previewPhotos, TYPE_SLUG),
    [effectiveContent, previewPhotos]
  );

  const editorToggleState = useMemo(
    () =>
      resolveEditorSectionToggleState(
        mergedStringMap,
        visibilityCtx,
        weddingEventId ? eventContentInitial : undefined
      ),
    [mergedStringMap, visibilityCtx, weddingEventId, eventContentInitial]
  );

  const [sectionVisibility, setSectionVisibility] = useState(editorToggleState);

  useEffect(() => {
    setSectionVisibility(editorToggleState);
  }, [editorToggleState]);

  function setSectionVisible(id: MemoriesSectionId, visible: boolean) {
    setSectionVisibility((prev) => ({ ...prev, [id]: visible }));
  }

  const sectionToggleProps = (id: MemoriesSectionId, showOnInvite = true) => ({
    sectionId: id,
    showOnInvite,
    visibilityChecked: sectionVisibility[id],
    onVisibilityChange: (checked: boolean) => setSectionVisible(id, checked),
    visibilityDisabled: isPending,
  });

  const resolvedSectionOrder = useMemo(
    () =>
      resolveMemoriesSectionOrder(
        mergedStringMap,
        weddingEventId ? eventContentInitial : undefined
      ),
    [mergedStringMap, weddingEventId, eventContentInitial]
  );

  const [sectionOrder, setSectionOrder] = useState(resolvedSectionOrder);

  useEffect(() => {
    setSectionOrder(resolvedSectionOrder);
  }, [resolvedSectionOrder]);

  const isSectionInEditor = useCallback(
    (id: MemoriesSectionId) => {
      if (id === "palette") return showLoveSection;
      if (id === "menu") return Boolean(menuCatalog) && Boolean(weddingEventId);
      if (id === "party") return false;
      return true;
    },
    [showLoveSection, menuCatalog, weddingEventId]
  );

  const editorSectionOrder = useMemo(
    () => sectionOrder.filter(isSectionInEditor),
    [sectionOrder, isSectionInEditor]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleSectionDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const visible = sectionOrder.filter(isSectionInEditor);
    const oldIndex = visible.indexOf(active.id as MemoriesSectionId);
    const newIndex = visible.indexOf(over.id as MemoriesSectionId);
    if (oldIndex < 0 || newIndex < 0) return;
    const reorderedVisible = arrayMove(visible, oldIndex, newIndex);
    let vi = 0;
    setSectionOrder(
      sectionOrder.map((id) => (isSectionInEditor(id) ? reorderedVisible[vi++]! : id))
    );
  }

  function renderField(field: InvitationFieldDef) {
    const v = cmsFieldStringValue(field, effectiveContent, effectiveStringMap, eventContentInitial, weddingEventId);
    const fontRole = getFieldFontRole(field);
    const fontControl = fontRole ? <InvitationFieldFontControl role={fontRole} /> : null;

    if (field.type === "audio") {
      const lane = audioLaneForFieldKey(field.key);
      if (!lane) return null;
      const slice = lane === "main" ? audioDrafts.main : audioDrafts.party;
      const resolved = resolveEffectiveAudioValue(lane, effectiveContent, effectiveStringMap, slice);
      return (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={`${field.key}_manual`}>{field.label}</Label>
          <p className="text-xs text-neutral-500">{field.description}</p>
          <AudioUploadField
            name={field.key}
            label=""
            description=""
            value={resolved}
            onChange={(url) => {
              setAudioDrafts((prev) => ({
                ...prev,
                [lane]: { currentUrl: url, dirty: true },
              }));
              logAudioState({ lane, dirty: true, urlLen: url.length, fieldKey: field.key });
            }}
            disabled={isPending}
          />
        </div>
      );
    }

    if (field.type === "boolean") {
      return (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={field.key}>{field.label}</Label>
          <select
            id={field.key}
            name={field.key}
            defaultValue={effectiveStringMap[field.key] === "false" ? "false" : "true"}
            disabled={isPending}
            className="w-full max-w-xs border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white"
          >
            <option value="true">Sí</option>
            <option value="false">No</option>
          </select>
        </div>
      );
    }

    if (field.type === "textarea" || TEXTAREA_KEYS.has(field.key)) {
      const isParentsHeading = field.key === "memories_parents_heading";
      const isReceptionVenue = field.key === "reception_venue";
      return (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={field.key}>{field.label}</Label>
          {fontControl}
          {isParentsHeading ? (
            <p className="text-xs text-neutral-500">
              {effectiveWeddingKind === "civil"
                ? "Texto narrativo de la boda civil (blockquote). Pulsa Enter para párrafos y firma."
                : "Hasta 2 líneas. Pulsa Enter para la segunda; los espacios se respetan tal cual."}
            </p>
          ) : null}
          <Textarea
            id={field.key}
            name={field.key}
            defaultValue={v}
            rows={isParentsHeading ? (effectiveWeddingKind === "civil" ? 8 : 2) : isReceptionVenue ? 2 : 4}
            disabled={isPending}
            placeholder={field.placeholder}
          />
        </div>
      );
    }

    return (
      <div key={field.key} className="space-y-1.5">
        <Label htmlFor={field.key}>{field.label}</Label>
        {fontControl}
        <Input
          id={field.key}
          name={field.key}
          type={field.type === "number" ? "number" : "text"}
          defaultValue={v}
          disabled={isPending}
          placeholder={field.placeholder}
        />
      </div>
    );
  }

  function renderEditorSectionBody(id: MemoriesSectionId): ReactNode {
    switch (id) {
      case "hero":
        return (
          <>
            {renderFieldsByKeys(["headline"])}
            <CoverImageUpload
              fieldName="cover_image_url"
              initialUrl={
                mergedPick(mergedStringMap, eventContentInitial, "cover_image_url", weddingEventId) ||
                content.cover_image_url
              }
              label="Imagen de portada"
            />
            <MemoriesPhotosSlotManager
              typeSlug={TYPE_SLUG}
              memoriesSection="hero"
              initialPhotos={slotPhotos}
              weddingEventId={weddingEventId}
              eventPhotoIds={eventPhotoIdSet}
              inheritedPhotos={inheritedSlotPhotos}
              compact
            />
          </>
        );
      case "countdown":
        return weddingEventId ? (
          <div className="space-y-4">
            <p className="text-xs text-neutral-500">
              Valores por defecto (Ajustes): {content.couple_names || "—"} · {content.wedding_date || "—"} · música{" "}
              {content.music_enabled ? "activada" : "desactivada"}.
            </p>
            <div>
              <Label htmlFor="couple_names">Nombres de la pareja</Label>
              <Input
                id="couple_names"
                name="couple_names"
                defaultValue={eventOverlayString(
                  "couple_names",
                  eventContentInitial,
                  content.couple_names,
                  weddingEventId
                )}
                placeholder={content.couple_names || "Blei y Davo"}
                className="mt-1"
                disabled={isPending}
              />
            </div>
            <div>
              <Label htmlFor="wedding_date">Fecha del countdown</Label>
              <Input
                id="wedding_date"
                name="wedding_date"
                type="date"
                defaultValue={eventOverlayString(
                  "wedding_date",
                  eventContentInitial,
                  content.wedding_date,
                  weddingEventId
                )}
                className="mt-1 max-w-xs"
                disabled={isPending}
              />
            </div>
            <div>
              <Label htmlFor="ceremony_time">Hora del evento</Label>
              <Input
                id="ceremony_time"
                name="ceremony_time"
                defaultValue={eventOverlayString(
                  "ceremony_time",
                  eventContentInitial,
                  content.ceremony_time,
                  weddingEventId
                )}
                placeholder={content.ceremony_time || "Ej. 4:00 p. m."}
                className="mt-1 max-w-xs"
                disabled={isPending}
              />
              <p className="mt-1 text-xs text-neutral-500">
                Se muestra en el RSVP junto a la fecha y alimenta el countdown. Déjalo vacío y
                guarda para usar la hora de Ajustes.
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-neutral-800">Música en la invitación</p>
                <p className="text-xs text-neutral-500">
                  Muestra el reproductor de audio para invitados de {eventLabel}.
                </p>
              </div>
              <EventMusicSwitch
                name="music_enabled"
                defaultChecked={
                  eventOverlayString(
                    "music_enabled",
                    eventContentInitial,
                    content.music_enabled ? "true" : "false",
                    weddingEventId
                  ) !== "false"
                }
                disabled={isPending}
              />
            </div>
          </div>
        ) : (
          <div className="text-sm text-neutral-700 space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p>
              <strong>Nombres de la pareja</strong>, <strong>fecha del countdown</strong>,{" "}
              <strong>hora</strong> e <strong>música global</strong> se editan en{" "}
              <Link href="/admin/settings" className="underline font-medium">
                Ajustes
              </Link>
              , o por evento en{" "}
              <Link href="/admin/content/event/civil" className="underline font-medium">
                Civil
              </Link>{" "}
              /{" "}
              <Link href="/admin/content/event/religious" className="underline font-medium">
                Religiosa
              </Link>
              .
            </p>
            <p className="text-xs text-neutral-500">
              Nombres actuales: {content.couple_names || "—"} · Fecha: {content.wedding_date || "—"} · Hora:{" "}
              {content.ceremony_time || "—"}
            </p>
          </div>
        );
      case "date":
        return renderFieldsByKeys(["memories_calendar_intro", "date_label"]);
      case "love_parents":
        return (
          <>
            {showLoveSection ? renderFieldsByKeys(["memories_love_message"]) : null}
            {renderFieldsByKeys([
              "memories_parents_heading",
              "memories_bride_parents_label",
              "memories_groom_parents_label",
              "bride_parent_1",
              "bride_parent_2",
              "groom_parent_1",
              "groom_parent_2",
            ])}
          </>
        );
      case "ceremony":
        return (
          <>
            {renderFieldsByKeys(["ceremony_time", "venue_name"])}
            <VenueMapPicker
              label="Lugar de la ceremonia"
              addressKey="venue_address"
              latKey="venue_lat"
              lngKey="venue_lng"
              initialAddress={mergedPick(
                mergedStringMap,
                eventContentInitial,
                "venue_address",
                weddingEventId
              )}
              initialLat={mergedPick(mergedStringMap, eventContentInitial, "venue_lat", weddingEventId)}
              initialLng={mergedPick(mergedStringMap, eventContentInitial, "venue_lng", weddingEventId)}
            />
            {renderFieldsByKeys([
              "maps_url_override",
              "waze_url_override",
              "apple_maps_url_override",
            ])}
          </>
        );
      case "arrival":
        return (
          <>
            <ArrivalFieldBlock
              fieldKey="parking_info"
              enabledKey="parking_info_enabled"
              label="Estacionamiento"
              placeholder="El local cuenta con espacio de estacionamiento muy limitado."
              defaultValue={mergedPick(
                mergedStringMap,
                eventContentInitial,
                "parking_info",
                weddingEventId
              )}
              defaultEnabled={isArrivalBlockEnabled(
                "parking_info_enabled",
                mergedStringMap,
                eventContentInitial,
                weddingEventId
              )}
              disabled={isPending}
            />
            <ArrivalFieldBlock
              fieldKey="valet_info"
              label="Valet"
              placeholder="Servicio de valet disponible en la entrada."
              defaultValue={mergedPick(
                mergedStringMap,
                eventContentInitial,
                "valet_info",
                weddingEventId
              )}
              disabled={isPending}
            />
            <ArrivalFieldBlock
              fieldKey="arrival_recommendations"
              label="Recomendaciones"
              placeholder="Llega con 15 minutos de anticipación."
              defaultValue={mergedPick(
                mergedStringMap,
                eventContentInitial,
                "arrival_recommendations",
                weddingEventId
              )}
              disabled={isPending}
            />
            <ArrivalFieldBlock
              fieldKey="transportation_notes"
              enabledKey="transportation_notes_enabled"
              label="Transporte (Uber / taxi)"
              placeholder="Te recomendamos llegar en Uber o taxi."
              defaultValue={mergedPick(
                mergedStringMap,
                eventContentInitial,
                "transportation_notes",
                weddingEventId
              )}
              defaultEnabled={isArrivalBlockEnabled(
                "transportation_notes_enabled",
                mergedStringMap,
                eventContentInitial,
                weddingEventId
              )}
              disabled={isPending}
            />
            <div className="rounded-lg border border-neutral-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label>Foto exterior del local</Label>
                <ArrivalVisibilityToggle
                  name="venue_exterior_enabled"
                  defaultChecked={isArrivalBlockEnabled(
                    "venue_exterior_enabled",
                    mergedStringMap,
                    eventContentInitial,
                    weddingEventId
                  )}
                  disabled={isPending}
                />
              </div>
              <CoverImageUpload
                fieldName="venue_image_url"
                initialUrl={mergedPick(
                  mergedStringMap,
                  eventContentInitial,
                  "venue_image_url",
                  weddingEventId
                )}
                label=""
              />
            </div>
          </>
        );
      case "torn_a":
        return (
          <MemoriesPhotosSlotManager
            typeSlug={TYPE_SLUG}
            memoriesSection="torn_a"
            initialPhotos={slotPhotos}
            weddingEventId={weddingEventId}
            eventPhotoIds={eventPhotoIdSet}
            inheritedPhotos={inheritedSlotPhotos}
            compact
          />
        );
      case "palette":
        return (
          <MemoriesPaletteEditor content={effectiveContent} mergedStringMap={effectiveStringMap} />
        );
      case "itinerary":
        return renderFieldsByKeys(["itinerary"]);
      case "torn_b":
        return (
          <MemoriesPhotosSlotManager
            typeSlug={TYPE_SLUG}
            memoriesSection="torn_b"
            initialPhotos={slotPhotos}
            weddingEventId={weddingEventId}
            eventPhotoIds={eventPhotoIdSet}
            inheritedPhotos={inheritedSlotPhotos}
            compact
          />
        );
      case "gift":
        return renderFieldsByKeys(["gift_note", "gift_qr_url"]);
      case "rsvp":
        return (
          <>
            {renderFieldsByKeys([
              "memories_rsvp_success_confirmed",
              "memories_rsvp_success_declined",
            ])}
            <MemoriesPhotosSlotManager
              typeSlug={TYPE_SLUG}
              memoriesSection="rsvp"
              initialPhotos={slotPhotos}
              weddingEventId={weddingEventId}
              eventPhotoIds={eventPhotoIdSet}
              inheritedPhotos={inheritedSlotPhotos}
              compact
            />
          </>
        );
      case "menu":
        return menuCatalog && weddingEventId ? (
          <MenuOptionsEditor initialCatalog={menuCatalog} weddingEventId={weddingEventId} />
        ) : null;
      case "hub_seating":
        return renderFieldsByKeys(["memories_hub_seating_intro", "memories_hub_seating_pending"]);
      case "music":
        return <>{musicFields.map((f) => renderField(f))}</>;
      case "guest_experience":
        return <GuestExperienceEditor content={effectiveContent} omitDressCode />;
      default:
        return null;
    }
  }

  function sectionEditorTitle(id: MemoriesSectionId, index: number): string {
    const meta = SECTION_EDITOR_LABELS[id];
    const suffix =
      id === "countdown" || id === "ceremony"
        ? weddingEventId
          ? ` — ${eventLabel}`
          : ""
        : "";
    return `${index + 1}. ${meta.label}${suffix}`;
  }

  function sectionEditorDescription(id: MemoriesSectionId): string {
    const meta = SECTION_EDITOR_LABELS[id];
    if (id === "countdown" && !weddingEventId) {
      return "Nombres, fecha del countdown e interruptor de música global.";
    }
    if (id === "menu" && weddingEventId) {
      return `Dos opciones por curso para menú estándar y vegetariano. El interruptor «Mostrar» aplica solo a la boda ${eventLabel} (hub y RSVP de ese evento).`;
    }
    if (id === "menu") {
      return "Dos opciones por curso para menú estándar y vegetariano. Los invitados verán solo el menú que corresponda.";
    }
    return meta.description;
  }

  function renderFieldsByKeys(keys: string[]) {
    return keys.map((key) => {
      const field = fieldByKey(key);
      if (!field) return null;
      return renderField(field);
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    const mainEffective = resolveEffectiveAudioValue("main", effectiveContent, effectiveStringMap, audioDrafts.main);
    const partyEffective = resolveEffectiveAudioValue("party", effectiveContent, effectiveStringMap, audioDrafts.party);

    for (const key of getPersistedAudioKeys()) {
      if (key === "audio_url" || key === "main_audio_file_url") {
        formData.set(key, mainEffective);
      } else if (key === "reception_audio_url" || key === "party_audio_file_url") {
        formData.set(key, partyEffective);
      }
    }

    logAudioSave({
      typeSlug: TYPE_SLUG,
      mainEffectiveLen: mainEffective.length,
      partyEffectiveLen: partyEffective.length,
      mainDirty: audioDrafts.main.dirty,
      partyDirty: audioDrafts.party.dirty,
      formDataAudio: {},
    });

    const { global: globalSections } =
      splitMemoriesSectionVisibilityForSave(sectionVisibility);

    if (weddingEventId) {
      // Event page: persist the FULL section state per-event so every section can
      // be toggled independently between civil and religious. Must match the merge
      // in resolveMemoriesSectionsOverrides / mergeMemoriesSectionsRow (all keys).
      formData.set("memories_sections_json", stringifyMemoriesSectionsJson(sectionVisibility));
      // Section order is global-only — never persist per-event.
      formData.delete("memories_section_order_json");
    } else {
      formData.set("memories_sections_json", stringifyMemoriesSectionsJson(globalSections));
      formData.set("memories_section_order_json", stringifyMemoriesSectionOrderJson(sectionOrder));
    }

    startTransition(async () => {
      if (weddingEventId) {
        const eventRes = await upsertEventContentAction(weddingEventId, formData);
        if ("error" in eventRes) {
          setError(eventRes.error);
          toast.error(eventRes.error);
          return;
        }
        const orderForm = new FormData();
        orderForm.set(
          "memories_section_order_json",
          stringifyMemoriesSectionOrderJson(sectionOrder)
        );
        const orderRes = await upsertContentAction(TYPE_SLUG, orderForm);
        if ("error" in orderRes) {
          setError(orderRes.error);
          toast.error(orderRes.error);
          return;
        }
        toast.success("Contenido del evento guardado.");
        router.refresh();
        return;
      }

      // Global page (no event context): save to global wedding_content.
      const result = await upsertContentAction(TYPE_SLUG, formData);
      if ("error" in result) {
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success("Contenido guardado.");
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
      {getPersistedAudioKeys().map((key) => {
        const mainVal = resolveEffectiveAudioValue("main", effectiveContent, effectiveStringMap, audioDrafts.main);
        const partyVal = resolveEffectiveAudioValue("party", effectiveContent, effectiveStringMap, audioDrafts.party);
        let value = "";
        if (key === "audio_url" || key === "main_audio_file_url") value = mainVal;
        else if (key === "reception_audio_url" || key === "party_audio_file_url") value = partyVal;
        return <input key={key} type="hidden" name={key} value={value} readOnly aria-hidden />;
      })}

      <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 space-y-3">
        <div>
          <Label htmlFor="wedding_kind">Tipo de boda</Label>
          <select
            id="wedding_kind"
            name="wedding_kind"
            defaultValue={effectiveWeddingKind}
            disabled={isPending}
            className="w-full max-w-xs border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white mt-1"
          >
            <option value="religiosa">Religiosa (muestra paleta)</option>
            <option value="civil">Civil (sin paleta)</option>
          </select>
        </div>
        <div>
          <Label htmlFor="rsvp_deadline">Fecha límite para confirmar</Label>
          <Input
            id="rsvp_deadline"
            name="rsvp_deadline"
            defaultValue={mergedPick(mergedStringMap, eventContentInitial, "rsvp_deadline", weddingEventId)}
            placeholder="1 de julio de 2026"
            className="max-w-xs mt-1"
            disabled={isPending}
          />
        </div>
      </div>

      <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50/80 px-4 py-2.5">
        <p className="text-xs text-neutral-600">
          Arrastra las secciones con el icono <GripVertical className="inline h-3.5 w-3.5 -mt-0.5" /> para
          cambiar el orden en la invitación. Las marcadas como «solo panel / hub» no aparecen en la
          invitación, pero puedes ordenarlas aquí.
        </p>
      </div>

      <input
        type="hidden"
        name="memories_section_order_json"
        value={weddingEventId ? "" : stringifyMemoriesSectionOrderJson(sectionOrder)}
        readOnly
        aria-hidden
      />

      <DndContext
        id={weddingEventId ? `memories-sections-${weddingEventId}` : "memories-sections-global"}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleSectionDragEnd}
      >
        <SortableContext items={editorSectionOrder} strategy={verticalListSortingStrategy}>
          <div className="space-y-4">
            {editorSectionOrder.map((id, index) => {
              const meta = SECTION_EDITOR_LABELS[id];
              const showOnInvite = meta.showOnInvite ?? !HUB_ONLY_MEMORIES_SECTION_IDS.has(id);
              return (
                <SortableMemoriesSection
                  key={id}
                  id={id}
                  title={sectionEditorTitle(id, index)}
                  description={sectionEditorDescription(id)}
                  defaultOpen={meta.defaultOpen}
                  {...sectionToggleProps(id, showOnInvite)}
                >
                  {renderEditorSectionBody(id)}
                </SortableMemoriesSection>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Guardar contenido
      </Button>

      {weddingEventId && eventSlug ? (
        <p className="text-xs text-neutral-500">
          Tras guardar, revisa la invitación en{" "}
          <Link
            href={`/admin/invitations/preview/invitation_type_a?event=${eventSlug}&preset=memories`}
            className="underline hover:text-neutral-800"
            target="_blank"
            rel="noopener noreferrer"
          >
            preview de {eventLabel}
          </Link>
          .
        </p>
      ) : null}
    </form>
  );
}

function isArrivalBlockEnabled(
  enabledKey: string,
  mergedStringMap: Record<string, string>,
  eventOverlay: Record<string, string>,
  weddingEventId?: string
): boolean {
  const raw = weddingEventId
    ? mergedPick(mergedStringMap, eventOverlay, enabledKey, weddingEventId)
    : mergedStringMap[enabledKey];
  return raw !== "false";
}

function ArrivalVisibilityToggle({
  name,
  defaultChecked,
  disabled,
  onCheckedChange,
}: {
  name: string;
  defaultChecked: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  const [checked, setChecked] = useState(defaultChecked);

  useEffect(() => {
    setChecked(defaultChecked);
  }, [defaultChecked]);

  function handleChange(next: boolean) {
    setChecked(next);
    onCheckedChange?.(next);
  }

  return (
    <div className="flex items-center gap-2 shrink-0">
      <span className="text-xs text-neutral-500">Mostrar</span>
      <input type="hidden" name={name} value={checked ? "true" : "false"} />
      <Switch checked={checked} onCheckedChange={handleChange} disabled={disabled} />
    </div>
  );
}

function ArrivalFieldBlock({
  fieldKey,
  enabledKey,
  label,
  placeholder,
  defaultValue,
  defaultEnabled = true,
  disabled,
}: {
  fieldKey: string;
  enabledKey?: string;
  label: string;
  placeholder: string;
  defaultValue: string;
  defaultEnabled?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="rounded-lg border border-neutral-200 p-4 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={fieldKey}>{label}</Label>
        {enabledKey ? (
          <ArrivalVisibilityToggle
            name={enabledKey}
            defaultChecked={defaultEnabled}
            disabled={disabled}
          />
        ) : null}
      </div>
      <Textarea
        id={fieldKey}
        name={fieldKey}
        defaultValue={defaultValue}
        placeholder={placeholder}
        rows={3}
        disabled={disabled}
      />
    </div>
  );
}

function EventMusicSwitch({
  name,
  defaultChecked,
  disabled,
}: {
  name: string;
  defaultChecked: boolean;
  disabled?: boolean;
}) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="shrink-0">
      <input type="hidden" name={name} value={checked ? "true" : "false"} />
      <Switch checked={checked} onCheckedChange={setChecked} disabled={disabled} />
    </div>
  );
}
