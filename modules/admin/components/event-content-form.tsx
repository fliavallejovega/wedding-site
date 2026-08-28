"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertEventContentAction } from "@/modules/admin/actions/event-content";

/** Per-event overlay fields. Keys must be in PER_EVENT_CONTENT_KEYS. */
const FIELDS: { key: string; label: string; type: "text" | "textarea" }[] = [
  { key: "date_label", label: "Etiqueta de fecha", type: "text" },
  { key: "ceremony_time", label: "Hora de ceremonia", type: "text" },
  { key: "venue_name", label: "Lugar (nombre)", type: "text" },
  { key: "venue_address", label: "Dirección", type: "textarea" },
  { key: "venue_lat", label: "Latitud", type: "text" },
  { key: "venue_lng", label: "Longitud", type: "text" },
  { key: "maps_url_override", label: "Google Maps (URL)", type: "text" },
  { key: "waze_url_override", label: "Waze (URL)", type: "text" },
  { key: "apple_maps_url_override", label: "Apple Maps (URL)", type: "text" },
  { key: "itinerary", label: "Itinerario", type: "textarea" },
  { key: "dress_code", label: "Código de vestimenta", type: "text" },
  { key: "dress_code_description", label: "Vestimenta — descripción", type: "textarea" },
  { key: "avoid_colors", label: "Colores a evitar", type: "text" },
];

export function EventContentForm({
  weddingEventId,
  initial,
}: {
  weddingEventId: string;
  initial: Record<string, string>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, initial[f.key] ?? ""]))
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    for (const f of FIELDS) fd.set(f.key, values[f.key] ?? "");
    startTransition(async () => {
      const res = await upsertEventContentAction(weddingEventId, fd);
      if ("error" in res) {
        toast.error(res.error);
      } else {
        toast.success("Contenido del evento guardado.");
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.label}</Label>
          {f.type === "textarea" ? (
            <Textarea
              id={f.key}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              rows={3}
            />
          ) : (
            <Input
              id={f.key}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          )}
        </div>
      ))}

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar contenido
        </Button>
        <p className="text-xs text-neutral-500">
          Vacío = hereda el contenido global (Type A).
        </p>
      </div>
    </form>
  );
}
