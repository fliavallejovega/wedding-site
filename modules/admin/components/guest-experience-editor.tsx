"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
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
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { InvitationContent } from "@/modules/invitation/queries";
import {
  stringifyGxJson,
  type GxContextualNote,
  type GxDressPaletteSwatch,
  type GxHotelItem,
  type GxScheduleItem,
} from "@/lib/invitation/guest-experience-schema";
import { v4 as uuidv4 } from "uuid";

function reindex<T extends { order: number }>(rows: T[]): T[] {
  return rows.map((r, i) => ({ ...r, order: i }));
}

function SortableRow({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex gap-2 items-start rounded-xl border border-neutral-200 bg-white p-3 shadow-sm"
    >
      <button
        type="button"
        className="mt-1 p-1 text-neutral-400 hover:text-neutral-700 cursor-grab active:cursor-grabbing touch-manipulation"
        {...attributes}
        {...listeners}
        aria-label="Reordenar"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="flex-1 min-w-0 space-y-2">{children}</div>
    </div>
  );
}

const GX_MAP_SIG = (c: InvitationContent) =>
  [
    c.venue_notes,
    c.venue_image_url,
    c.maps_url_override,
    c.waze_url_override,
    c.apple_maps_url_override,
    c.parking_info,
    c.valet_info,
    c.arrival_recommendations,
    c.transportation_notes,
    c.dress_code_title,
    c.dress_code_description,
    c.dress_code_notes,
    c.avoid_colors,
    JSON.stringify(c.dress_code_palette),
    JSON.stringify(c.dress_code_gallery_urls),
    JSON.stringify(c.gx_hotels),
    JSON.stringify(c.gx_schedule),
    JSON.stringify(c.gx_contextual_notes),
    String(c.guest_experience_enabled),
  ].join("\u0000");

export function GuestExperienceEditor({
  content,
  omitDressCode = false,
}: {
  content: InvitationContent;
  /** When true, dress code / palette fields are edited elsewhere (Memories CMS). */
  omitDressCode?: boolean;
}) {
  const [gxEnabled, setGxEnabled] = useState(content.guest_experience_enabled !== false);
  const [venueNotes, setVenueNotes] = useState(content.venue_notes);
  const [venueImageUrl, setVenueImageUrl] = useState(content.venue_image_url);
  const [mapsOverride, setMapsOverride] = useState(content.maps_url_override);
  const [wazeOverride, setWazeOverride] = useState(content.waze_url_override);
  const [appleOverride, setAppleOverride] = useState(content.apple_maps_url_override);
  const [parkingInfo, setParkingInfo] = useState(content.parking_info);
  const [valetInfo, setValetInfo] = useState(content.valet_info);
  const [arrivalRec, setArrivalRec] = useState(content.arrival_recommendations);
  const [transportNotes, setTransportNotes] = useState(content.transportation_notes);
  const [dressTitle, setDressTitle] = useState(content.dress_code_title);
  const [dressDesc, setDressDesc] = useState(content.dress_code_description);
  const [dressNotes, setDressNotes] = useState(content.dress_code_notes);
  const [avoidColors, setAvoidColors] = useState(content.avoid_colors);
  const [palette, setPalette] = useState<GxDressPaletteSwatch[]>(content.dress_code_palette);
  const [galleryUrls, setGalleryUrls] = useState<string[]>(content.dress_code_gallery_urls);
  const [hotels, setHotels] = useState<GxHotelItem[]>(content.gx_hotels);
  const [schedule, setSchedule] = useState<GxScheduleItem[]>(content.gx_schedule);
  const [notes, setNotes] = useState<GxContextualNote[]>(content.gx_contextual_notes);

  const sig = useMemo(() => GX_MAP_SIG(content), [content]);

  useEffect(() => {
    setGxEnabled(content.guest_experience_enabled !== false);
    setVenueNotes(content.venue_notes);
    setVenueImageUrl(content.venue_image_url);
    setMapsOverride(content.maps_url_override);
    setWazeOverride(content.waze_url_override);
    setAppleOverride(content.apple_maps_url_override);
    setParkingInfo(content.parking_info);
    setValetInfo(content.valet_info);
    setArrivalRec(content.arrival_recommendations);
    setTransportNotes(content.transportation_notes);
    setDressTitle(content.dress_code_title);
    setDressDesc(content.dress_code_description);
    setDressNotes(content.dress_code_notes);
    setAvoidColors(content.avoid_colors);
    setPalette(content.dress_code_palette);
    setGalleryUrls(content.dress_code_gallery_urls);
    setHotels(content.gx_hotels);
    setSchedule(content.gx_schedule);
    setNotes(content.gx_contextual_notes);
  }, [sig, content]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const onDragHotels = useCallback((e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = hotels.findIndex((h) => h.id === active.id);
    const newIndex = hotels.findIndex((h) => h.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setHotels(reindex(arrayMove(hotels, oldIndex, newIndex)));
  }, [hotels]);

  const onDragSchedule = useCallback((e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = schedule.findIndex((h) => h.id === active.id);
    const newIndex = schedule.findIndex((h) => h.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setSchedule(reindex(arrayMove(schedule, oldIndex, newIndex)));
  }, [schedule]);

  const onDragNotes = useCallback((e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = notes.findIndex((h) => h.id === active.id);
    const newIndex = notes.findIndex((h) => h.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setNotes(reindex(arrayMove(notes, oldIndex, newIndex)));
  }, [notes]);

  const inputCls =
    "w-full rounded-lg border border-neutral-200 bg-neutral-50/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-300";

  return (
    <div className="space-y-12 text-neutral-800">
      <header className="space-y-1 border-b border-neutral-200 pb-6">
        <p className="text-[10px] uppercase tracking-[0.35em] text-neutral-500">Invitación A</p>
        <h2 className="text-xl font-light tracking-tight text-neutral-900">Guest Experience</h2>
        <p className="text-sm text-neutral-500 leading-relaxed max-w-xl">
          Mapa, llegada, vestimenta, hoteles, itinerario editorial y notas para invitados. Todo es opcional y se muestra solo si hay contenido.
        </p>
      </header>

      <input type="hidden" name="guest_experience_enabled" value={gxEnabled ? "true" : "false"} readOnly />
      {!omitDressCode && (
        <input type="hidden" name="dress_code_palette_json" value={stringifyGxJson(palette)} readOnly />
      )}
      <input type="hidden" name="dress_code_gallery_json" value={stringifyGxJson(galleryUrls)} readOnly />
      <input type="hidden" name="guest_experience_hotels_json" value={stringifyGxJson(hotels)} readOnly />
      <input type="hidden" name="gx_schedule_json" value={stringifyGxJson(schedule)} readOnly />
      <input type="hidden" name="gx_contextual_notes_json" value={stringifyGxJson(notes)} readOnly />

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Visibilidad</h3>
        <div className="flex items-center gap-3">
          <input
            id="gx-enabled-toggle"
            type="checkbox"
            checked={gxEnabled}
            onChange={(e) => setGxEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-neutral-300"
          />
          <Label htmlFor="gx-enabled-toggle" className="text-sm font-normal cursor-pointer">
            Mostrar bloque Guest Experience en la invitación
          </Label>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Ubicación / mapa</h3>
        <p className="text-xs text-neutral-500">
          Ceremonia: usa lat/lng y dirección en la pestaña <strong>Principal</strong> (mapa). Aquí añades notas, imagen y URLs opcionales.
        </p>
        <div>
          <Label className="text-xs text-neutral-600">Notas del venue</Label>
          <Textarea name="venue_notes" value={venueNotes} onChange={(e) => setVenueNotes(e.target.value)} rows={3} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Imagen del venue (URL)</Label>
          <Input name="venue_image_url" value={venueImageUrl} onChange={(e) => setVenueImageUrl(e.target.value)} className={`mt-1 ${inputCls}`} />
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs text-neutral-600">Google Maps (override)</Label>
            <Input name="maps_url_override" value={mapsOverride} onChange={(e) => setMapsOverride(e.target.value)} className={`mt-1 ${inputCls}`} />
          </div>
          <div>
            <Label className="text-xs text-neutral-600">Waze (override)</Label>
            <Input name="waze_url_override" value={wazeOverride} onChange={(e) => setWazeOverride(e.target.value)} className={`mt-1 ${inputCls}`} />
          </div>
          <div>
            <Label className="text-xs text-neutral-600">Apple Maps (override)</Label>
            <Input name="apple_maps_url_override" value={appleOverride} onChange={(e) => setAppleOverride(e.target.value)} className={`mt-1 ${inputCls}`} />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Cómo llegar</h3>
        <div>
          <Label className="text-xs text-neutral-600">Estacionamiento</Label>
          <Textarea name="parking_info" value={parkingInfo} onChange={(e) => setParkingInfo(e.target.value)} rows={3} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Valet</Label>
          <Textarea name="valet_info" value={valetInfo} onChange={(e) => setValetInfo(e.target.value)} rows={2} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Recomendaciones de llegada</Label>
          <Textarea name="arrival_recommendations" value={arrivalRec} onChange={(e) => setArrivalRec(e.target.value)} rows={3} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Transporte</Label>
          <Textarea name="transportation_notes" value={transportNotes} onChange={(e) => setTransportNotes(e.target.value)} rows={3} className={`mt-1 ${inputCls}`} />
        </div>
      </section>

      {!omitDressCode && (
      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Dress code (editorial)</h3>
        <div>
          <Label className="text-xs text-neutral-600">Título</Label>
          <Input name="dress_code_title" value={dressTitle} onChange={(e) => setDressTitle(e.target.value)} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Descripción</Label>
          <Textarea name="dress_code_description" value={dressDesc} onChange={(e) => setDressDesc(e.target.value)} rows={4} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Notas</Label>
          <Textarea name="dress_code_notes" value={dressNotes} onChange={(e) => setDressNotes(e.target.value)} rows={2} className={`mt-1 ${inputCls}`} />
        </div>
        <div>
          <Label className="text-xs text-neutral-600">Colores a evitar</Label>
          <Textarea name="avoid_colors" value={avoidColors} onChange={(e) => setAvoidColors(e.target.value)} rows={2} className={`mt-1 ${inputCls}`} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-neutral-600">Paleta (swatches)</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setPalette([...palette, { hex: "#E8E4DF", label: "" }])}
            >
              <Plus className="h-3 w-3 mr-1" /> Añadir color
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {palette.map((sw, i) => (
              <div key={i} className="flex items-center gap-1 rounded-lg border border-neutral-200 p-2 bg-white">
                <input
                  type="color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(sw.hex) ? sw.hex : "#E8E4DF"}
                  onChange={(e) => {
                    const next = [...palette];
                    next[i] = { ...next[i], hex: e.target.value };
                    setPalette(next);
                  }}
                  className="h-8 w-10 cursor-pointer border-0 bg-transparent"
                />
                <Input
                  value={sw.label ?? ""}
                  onChange={(e) => {
                    const next = [...palette];
                    next[i] = { ...next[i], label: e.target.value };
                    setPalette(next);
                  }}
                  placeholder="Etiqueta"
                  className="w-24 h-8 text-xs border-0 bg-transparent"
                />
                <button type="button" className="p-1 text-neutral-400 hover:text-red-500" onClick={() => setPalette(palette.filter((_, j) => j !== i))}>
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-neutral-600">Galería mood (URLs, una por línea)</Label>
            <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setGalleryUrls([...galleryUrls, ""])}>
              <Plus className="h-3 w-3 mr-1" /> Fila
            </Button>
          </div>
          {galleryUrls.map((url, i) => (
            <div key={i} className="flex gap-2">
              <Input value={url} onChange={(e) => {
                const n = [...galleryUrls];
                n[i] = e.target.value;
                setGalleryUrls(n);
              }} className={inputCls} placeholder="https://…" />
              <Button type="button" variant="ghost" size="icon" onClick={() => setGalleryUrls(galleryUrls.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </section>
      )}

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Hoteles recomendados</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs shrink-0"
            onClick={() =>
              setHotels(
                reindex([
                  ...hotels,
                  {
                    id: uuidv4(),
                    order: hotels.length,
                    name: "",
                    image_url: "",
                    distance_text: "",
                    short_description: "",
                    booking_url: "",
                    maps_url: "",
                    price_range: "",
                    featured: false,
                  },
                ])
              )
            }
          >
            <Plus className="h-3 w-3 mr-1" /> Añadir
          </Button>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragHotels}>
          <SortableContext items={hotels.map((h) => h.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {hotels.map((h) => (
                <SortableRow key={h.id} id={h.id}>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <Input
                      value={h.name}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, name: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Nombre del hotel"
                    />
                    <Input
                      value={h.image_url}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, image_url: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Imagen URL"
                    />
                    <Input
                      value={h.distance_text}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, distance_text: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Distancia (ej. 12 min en coche)"
                    />
                    <Input
                      value={h.price_range}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, price_range: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Rango de precio"
                    />
                    <Input
                      value={h.booking_url}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, booking_url: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Reserva URL"
                    />
                    <Input
                      value={h.maps_url}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, maps_url: e.target.value } : x)))}
                      className={inputCls}
                      placeholder="Maps URL"
                    />
                  </div>
                  <Textarea
                    value={h.short_description}
                    onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, short_description: e.target.value } : x)))}
                    rows={2}
                    className={inputCls}
                    placeholder="Descripción corta"
                  />
                  <label className="flex items-center gap-2 text-xs text-neutral-600">
                    <input
                      type="checkbox"
                      checked={h.featured}
                      onChange={(e) => setHotels(hotels.map((x) => (x.id === h.id ? { ...x, featured: e.target.checked } : x)))}
                    />
                    Destacado
                  </label>
                  <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => setHotels(reindex(hotels.filter((x) => x.id !== h.id)))}>
                    Eliminar hotel
                  </Button>
                </SortableRow>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </section>

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Itinerario (estructurado)</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs shrink-0"
            onClick={() =>
              setSchedule(
                reindex([
                  ...schedule,
                  {
                    id: uuidv4(),
                    order: schedule.length,
                    time: "",
                    title: "",
                    description: "",
                    location: "",
                    icon: "✦",
                  },
                ])
              )
            }
          >
            <Plus className="h-3 w-3 mr-1" /> Bloque
          </Button>
        </div>
        <p className="text-xs text-neutral-500">Si hay bloques aquí, sustituyen la vista del itinerario de texto en Principal.</p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragSchedule}>
          <SortableContext items={schedule.map((h) => h.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {schedule.map((h) => (
                <SortableRow key={h.id} id={h.id}>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <Input value={h.time} onChange={(e) => setSchedule(schedule.map((x) => (x.id === h.id ? { ...x, time: e.target.value } : x)))} className={inputCls} placeholder="4:30 PM" />
                    <Input value={h.icon} onChange={(e) => setSchedule(schedule.map((x) => (x.id === h.id ? { ...x, icon: e.target.value } : x)))} className={inputCls} placeholder="Icono" />
                    <Input value={h.title} onChange={(e) => setSchedule(schedule.map((x) => (x.id === h.id ? { ...x, title: e.target.value } : x)))} className={`${inputCls} sm:col-span-2`} placeholder="Ceremonia" />
                    <Input value={h.location} onChange={(e) => setSchedule(schedule.map((x) => (x.id === h.id ? { ...x, location: e.target.value } : x)))} className={`${inputCls} col-span-2`} placeholder="Ubicación" />
                  </div>
                  <Textarea value={h.description} onChange={(e) => setSchedule(schedule.map((x) => (x.id === h.id ? { ...x, description: e.target.value } : x)))} rows={2} className={inputCls} placeholder="Descripción opcional" />
                  <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => setSchedule(reindex(schedule.filter((x) => x.id !== h.id)))}>
                    Eliminar
                  </Button>
                </SortableRow>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </section>

      <section className="space-y-4 rounded-2xl border border-neutral-100 bg-white/60 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-neutral-500">Notas contextuales</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-xs shrink-0"
            onClick={() =>
              setNotes(
                reindex([
                  ...notes,
                  { id: uuidv4(), order: notes.length, title: "", body: "", icon: "" },
                ])
              )
            }
          >
            <Plus className="h-3 w-3 mr-1" /> Nota
          </Button>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragNotes}>
          <SortableContext items={notes.map((h) => h.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {notes.map((h) => (
                <SortableRow key={h.id} id={h.id}>
                  <Input value={h.icon ?? ""} onChange={(e) => setNotes(notes.map((x) => (x.id === h.id ? { ...x, icon: e.target.value } : x)))} className={inputCls} placeholder="Icono opcional" />
                  <Input value={h.title} onChange={(e) => setNotes(notes.map((x) => (x.id === h.id ? { ...x, title: e.target.value } : x)))} className={inputCls} placeholder="Título" />
                  <Textarea value={h.body} onChange={(e) => setNotes(notes.map((x) => (x.id === h.id ? { ...x, body: e.target.value } : x)))} rows={3} className={inputCls} placeholder="Contenido" />
                  <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => setNotes(reindex(notes.filter((x) => x.id !== h.id)))}>
                    Eliminar
                  </Button>
                </SortableRow>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </section>
    </div>
  );
}
