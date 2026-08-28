"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createWeddingEventAction,
  setPrimaryWeddingEventAction,
  updateWeddingEventAction,
} from "@/modules/wedding/actions/events";
import type { WeddingEvent } from "@/lib/wedding-events/types";

export function EventsClient({ events }: { events: WeddingEvent[] }) {
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await createWeddingEventAction(fd);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success("Evento creado");
        setShowForm(false);
        e.currentTarget.reset();
      }
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-neutral-500">
          Gestiona bodas y momentos (religiosa, civil, recepción, etc.). Los slugs se usan en URLs.
        </p>
        <Button type="button" variant="outline" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Cancelar" : "Nuevo evento"}
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4 max-w-lg"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Nombre</Label>
              <Input name="name" required className="mt-1" placeholder="Recepción" />
            </div>
            <div>
              <Label className="text-xs">Slug (URL)</Label>
              <Input name="slug" required className="mt-1" placeholder="reception" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Tipo</Label>
            <Input name="event_type" defaultValue="other" className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Fecha</Label>
            <Input name="event_date" type="date" className="mt-1" />
          </div>
          <Button type="submit" disabled={isPending}>
            Crear
          </Button>
        </form>
      )}

      <div className="space-y-4">
        {events.map((ev) => (
          <EventRow key={ev.id} event={ev} disabled={isPending} />
        ))}
      </div>
    </div>
  );
}

function EventRow({ event, disabled }: { event: WeddingEvent; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await updateWeddingEventAction(event.id, fd);
      if ("error" in r) toast.error(r.error);
      else {
        toast.success("Guardado");
        setOpen(false);
      }
    });
  }

  function makePrimary() {
    startTransition(async () => {
      const r = await setPrimaryWeddingEventAction(event.id);
      if ("error" in r) toast.error(r.error);
      else toast.success("Evento primario actualizado");
    });
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div>
          <p className="font-medium text-neutral-900">
            {event.name}
            {event.is_primary && (
              <span className="ml-2 text-[10px] uppercase tracking-wide text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                Primario
              </span>
            )}
            {!event.is_active && (
              <span className="ml-2 text-[10px] uppercase text-neutral-500">Inactivo</span>
            )}
          </p>
          <p className="text-xs text-neutral-500 mt-0.5">
            /{event.slug} · {event.event_type}
            {event.event_date ? ` · ${event.event_date}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {!event.is_primary && (
            <Button type="button" variant="ghost" size="sm" disabled={disabled || isPending} onClick={makePrimary}>
              Hacer primario
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
            Editar
          </Button>
        </div>
      </div>
      {open && (
        <form onSubmit={save} className="mt-4 pt-4 border-t border-neutral-100 space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Nombre</Label>
              <Input name="name" defaultValue={event.name} required className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Slug</Label>
              <Input name="slug" defaultValue={event.slug} required className="mt-1" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Descripción</Label>
            <Textarea name="description" defaultValue={event.description ?? ""} rows={2} className="mt-1" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Tipo</Label>
              <Input name="event_type" defaultValue={event.event_type} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Orden</Label>
              <Input name="sort_order" type="number" defaultValue={event.sort_order} className="mt-1" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Fecha</Label>
            <Input name="event_date" type="date" defaultValue={event.event_date ?? ""} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Lugar</Label>
            <Input name="venue_name" defaultValue={event.venue_name ?? ""} className="mt-1" />
          </div>
          <div>
            <Label className="text-xs">Dirección</Label>
            <Input name="venue_address" defaultValue={event.venue_address ?? ""} className="mt-1" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="hidden" name="is_active" value="false" />
            <input
              type="checkbox"
              name="is_active"
              value="true"
              defaultChecked={event.is_active}
              onChange={(e) => {
                const hidden = e.currentTarget.form?.querySelector(
                  'input[type="hidden"][name="is_active"]'
                ) as HTMLInputElement | null;
                if (hidden) hidden.disabled = e.currentTarget.checked;
              }}
            />
            Activo
          </label>
          <Button type="submit" size="sm" disabled={isPending}>
            Guardar
          </Button>
        </form>
      )}
    </div>
  );
}
