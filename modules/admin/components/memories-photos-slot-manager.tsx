"use client";

import { useState, useRef, useTransition, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Upload, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  addInvitationPhotoAction,
  deleteInvitationPhotoAction,
} from "@/modules/admin/actions/invitation-photos";
import {
  addEventPhotoSlotAction,
  deleteEventPhotoAction,
} from "@/modules/admin/actions/event-content";
import {
  MEMORIES_PHOTO_SECTION_LABELS,
  type MemoriesPhotoSection,
} from "@/lib/invitation/memories-photos";
import type { InvitationPhoto } from "@/types/database";

interface Props {
  typeSlug: string;
  memoriesSection: MemoriesPhotoSection;
  /** Fotos editables: globales o solo del evento (según página). */
  initialPhotos: InvitationPhoto[];
  compact?: boolean;
  /** When set, photos are stored per-event (wedding_event_photos) instead of global. */
  weddingEventId?: string | null;
  /** IDs belonging to wedding_event_photos (vs inherited global invitation_photos). */
  eventPhotoIds?: ReadonlySet<string>;
  /** Fotos globales heredadas (solo lectura) cuando el evento aún no tiene propias. */
  inheritedPhotos?: InvitationPhoto[];
}

type PendingFile = {
  id: string;
  file: File;
  previewUrl: string;
};

function photoIdsKey(photos: InvitationPhoto[]): string {
  return photos.map((p) => p.id).join(",");
}

export function MemoriesPhotosSlotManager({
  typeSlug,
  memoriesSection,
  initialPhotos,
  compact = false,
  weddingEventId = null,
  eventPhotoIds,
  inheritedPhotos = [],
}: Props) {
  const router = useRouter();
  const sectionPhotos = useMemo(
    () => initialPhotos.filter((p) => p.memories_section === memoriesSection),
    [initialPhotos, memoriesSection]
  );
  const inheritedSectionPhotos = useMemo(
    () => inheritedPhotos.filter((p) => p.memories_section === memoriesSection),
    [inheritedPhotos, memoriesSection]
  );

  const [photos, setPhotos] = useState<InvitationPhoto[]>(sectionPhotos);
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const inputId = weddingEventId
    ? `photo-upload-${weddingEventId}-${memoriesSection}`
    : `photo-upload-${memoriesSection}`;
  const meta = MEMORIES_PHOTO_SECTION_LABELS[memoriesSection];
  const serverKey = photoIdsKey(sectionPhotos);

  useEffect(() => {
    setPhotos(sectionPhotos);
  }, [serverKey, sectionPhotos]);

  async function uploadOne(item: PendingFile): Promise<InvitationPhoto | null> {
    try {
      const fd = new FormData();
      fd.append("file", item.file);
      fd.append("prefix", "media");

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al subir");

      const result = weddingEventId
        ? await addEventPhotoSlotAction(weddingEventId, json.url as string, "", memoriesSection)
        : await addInvitationPhotoAction(typeSlug, json.url as string, "", memoriesSection);
      if ("error" in result) throw new Error(result.error);

      URL.revokeObjectURL(item.previewUrl);
      return result.photo;
    } catch (err) {
      toast.error(`Error con "${item.file.name}": ${(err as Error).message}`);
      URL.revokeObjectURL(item.previewUrl);
      return null;
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    if (fileRef.current) fileRef.current.value = "";

    const newItems: PendingFile[] = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setPending(newItems);
    setUploading(true);

    try {
      const saved: InvitationPhoto[] = [];
      for (const item of newItems) {
        const photo = await uploadOne(item);
        if (photo) {
          saved.push(photo);
          setPhotos((prev) => [...prev, photo]);
        }
      }

      if (saved.length) {
        toast.success(
          saved.length === 1 ? "Foto guardada." : `${saved.length} fotos guardadas.`
        );
        router.refresh();
      } else if (files.length > 0) {
        toast.error("No se pudo guardar ninguna foto. Intenta de nuevo.");
      }
    } finally {
      setPending([]);
      setUploading(false);
    }
  }

  function handleDelete(photo: InvitationPhoto) {
    if (!confirm("¿Eliminar esta foto?")) return;
    const isEventOwned = Boolean(weddingEventId && eventPhotoIds?.has(photo.id));
    startTransition(async () => {
      const result = isEventOwned
        ? await deleteEventPhotoAction(photo.id)
        : await deleteInvitationPhotoAction(photo.id, typeSlug);
      if ("error" in result) toast.error(result.error);
      else {
        setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
        toast.success(isEventOwned ? "Foto eliminada." : "Foto compartida eliminada.");
        router.refresh();
      }
    });
  }

  const busy = uploading || isPending;
  const showInherited =
    weddingEventId && inheritedSectionPhotos.length > 0 && photos.length === 0 && !uploading;

  return (
    <div className={compact ? "space-y-3" : "space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/80 p-4"}>
      <div>
        <p className="text-sm font-medium text-neutral-800">{meta.title}</p>
        <p className="text-xs text-neutral-500 mt-0.5">{meta.description}</p>
        <p className="text-xs text-neutral-400 mt-1">
          Se guardan automáticamente al seleccionarlas. Puedes elegir varias a la vez.
        </p>
        {weddingEventId ? (
          <p className="text-xs text-neutral-500 mt-1">
            Solo se editan las fotos de este evento. Si no hay ninguna, la invitación hereda las
            globales.
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          className="hidden"
          id={inputId}
          onChange={handleFileChange}
          disabled={busy}
        />
        <label
          htmlFor={inputId}
          className={`inline-flex items-center gap-2 px-3 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-600 cursor-pointer hover:border-neutral-400 hover:bg-white transition-colors bg-white ${busy ? "opacity-50 pointer-events-none" : ""}`}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {uploading ? "Guardando…" : "Añadir fotos"}
        </label>
      </div>

      {pending.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {pending.map((item) => (
            <div
              key={item.id}
              className="relative aspect-square rounded-lg overflow-hidden border border-neutral-200"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.previewUrl} alt="" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-white animate-spin" />
              </div>
            </div>
          ))}
        </div>
      )}

      {showInherited ? (
        <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 px-3 py-3 space-y-2">
          <p className="text-xs text-neutral-600">
            Heredadas de la invitación global (solo lectura). Sube fotos aquí para reemplazarlas en
            este evento.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 opacity-80">
            {inheritedSectionPhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="relative aspect-square rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption ?? `Heredada ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <span className="absolute left-1 top-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  Global
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {photos.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="group relative aspect-square rounded-lg overflow-hidden border border-neutral-200 bg-neutral-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={photo.caption ?? `Foto ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-black/40 flex items-center justify-center transition-opacity">
                <button
                  type="button"
                  onClick={() => handleDelete(photo)}
                  disabled={isPending}
                  className="p-1.5 bg-white rounded-full shadow text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        !uploading &&
        !showInherited && <p className="text-xs text-neutral-400">Sin fotos en esta sección.</p>
      )}
    </div>
  );
}
