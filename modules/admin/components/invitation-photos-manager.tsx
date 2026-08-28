"use client";

import { useState, useRef, useTransition } from "react";
import { Upload, Trash2, Loader2, ImagePlus, X, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  addInvitationPhotoAction,
  deleteInvitationPhotoAction,
} from "@/modules/admin/actions/invitation-photos";
import type { InvitationPhoto } from "@/types/database";

interface Props {
  typeSlug: string;
  initialPhotos: InvitationPhoto[];
}

type PendingFile = {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  uploading: boolean;
  done: boolean;
};

export function InvitationPhotosManager({ typeSlug, initialPhotos }: Props) {
  const [photos, setPhotos] = useState<InvitationPhoto[]>(initialPhotos);
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [uploadingAll, setUploadingAll] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    const newItems: PendingFile[] = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      caption: "",
      uploading: false,
      done: false,
    }));

    setPending((prev) => [...prev, ...newItems]);
    if (fileRef.current) fileRef.current.value = "";
  }

  function removeFromQueue(id: string) {
    setPending((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  function updateCaption(id: string, caption: string) {
    setPending((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));
  }

  async function uploadOne(item: PendingFile): Promise<InvitationPhoto | null> {
    setPending((prev) => prev.map((p) => (p.id === item.id ? { ...p, uploading: true } : p)));
    try {
      const fd = new FormData();
      fd.append("file", item.file);
      fd.append("prefix", "media");

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Upload failed");

      const url: string = json.url;

      const result = await addInvitationPhotoAction(typeSlug, url, item.caption);
      if ("error" in result) throw new Error(result.error);

      setPending((prev) => prev.map((p) => (p.id === item.id ? { ...p, uploading: false, done: true } : p)));
      URL.revokeObjectURL(item.previewUrl);

      return result.photo;
    } catch (err) {
      setPending((prev) => prev.map((p) => (p.id === item.id ? { ...p, uploading: false } : p)));
      toast.error(`Error con "${item.file.name}": ${(err as Error).message}`);
      return null;
    }
  }

  async function handleUploadAll() {
    const queue = pending.filter((p) => !p.done);
    if (!queue.length) return;
    setUploadingAll(true);

    const results: InvitationPhoto[] = [];
    for (const item of queue) {
      const photo = await uploadOne(item);
      if (photo) results.push(photo);
    }

    if (results.length) {
      setPhotos((prev) => [...prev, ...results]);
      toast.success(
        results.length === 1
          ? "Foto añadida a la galería."
          : `${results.length} fotos añadidas a la galería.`
      );
      setPending([]);
    }

    setUploadingAll(false);
  }

  function handleDelete(photo: InvitationPhoto) {
    if (!confirm("¿Eliminar esta foto de la galería?")) return;
    startTransition(async () => {
      const result = await deleteInvitationPhotoAction(photo.id, typeSlug);
      if ("error" in result) toast.error(result.error);
      else {
        setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
        toast.success("Foto eliminada.");
      }
    });
  }

  const busy = uploadingAll || isPending;
  const queueCount = pending.filter((p) => !p.done).length;

  return (
    <div className="space-y-6">
      {/* Upload area */}
      <div className="border-2 border-dashed border-neutral-200 rounded-xl p-6 space-y-4 bg-neutral-50">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-neutral-200">
            <ImagePlus className="h-4 w-4 text-neutral-500" />
          </div>
          <div>
            <p className="text-sm font-medium text-neutral-900">Añadir fotos</p>
            <p className="text-xs text-neutral-400">JPG, PNG o WebP · máx. 10 MB · puedes seleccionar varias a la vez</p>
          </div>
        </div>

        {/* File picker */}
        <div className="flex items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            multiple
            className="hidden"
            id="photo-upload"
            onChange={handleFileChange}
          />
          <label
            htmlFor="photo-upload"
            className="inline-flex items-center gap-2 px-4 py-2 border border-neutral-200 rounded-lg text-sm text-neutral-600 cursor-pointer hover:border-neutral-400 hover:bg-white transition-colors"
          >
            <Upload className="h-4 w-4" />
            Seleccionar fotos
          </label>
          {queueCount > 0 && (
            <span className="text-xs text-neutral-500">
              {queueCount} foto{queueCount !== 1 ? "s" : ""} en cola
            </span>
          )}
        </div>

        {/* Preview grid for pending files */}
        {pending.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {pending.map((item) => (
                <div key={item.id} className="relative rounded-xl border border-neutral-200 bg-white overflow-hidden">
                  {/* Thumbnail */}
                  <div className="relative aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-cover"
                    />
                    {/* Status overlay */}
                    {item.uploading && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 text-white animate-spin" />
                      </div>
                    )}
                    {item.done && (
                      <div className="absolute inset-0 bg-green-500/40 flex items-center justify-center">
                        <CheckCircle2 className="h-6 w-6 text-white" />
                      </div>
                    )}
                    {/* Remove button */}
                    {!item.uploading && !item.done && (
                      <button
                        onClick={() => removeFromQueue(item.id)}
                        className="absolute top-1 right-1 p-0.5 bg-white rounded-full shadow text-neutral-500 hover:text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {/* Caption input */}
                  {!item.done && (
                    <div className="p-2">
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) => updateCaption(item.id, e.target.value)}
                        placeholder="Descripción (opcional)"
                        disabled={item.uploading}
                        className="w-full text-xs px-2 py-1 border border-neutral-200 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400 disabled:opacity-50"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Upload all button */}
            {queueCount > 0 && (
              <button
                onClick={handleUploadAll}
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-900 text-white text-sm rounded-lg hover:bg-neutral-700 disabled:opacity-50 transition-colors"
              >
                {uploadingAll ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploadingAll
                  ? "Subiendo..."
                  : queueCount === 1
                  ? "Subir foto"
                  : `Subir ${queueCount} fotos`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Current photos grid */}
      {photos.length > 0 ? (
        <div>
          <p className="text-sm font-medium text-neutral-700 mb-3">
            Fotos en la galería ({photos.length})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((photo, idx) => (
              <div
                key={photo.id}
                className="group relative aspect-square rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption ?? `Foto ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <button
                    onClick={() => handleDelete(photo)}
                    disabled={isPending}
                    className="p-2 bg-white rounded-full shadow text-red-500 hover:bg-red-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {photo.caption && (
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1.5">
                    <p className="text-white text-[10px] truncate">{photo.caption}</p>
                  </div>
                )}
                <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/50 text-white text-[9px] font-bold flex items-center justify-center">
                  {idx + 1}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-neutral-400 mt-2">
            Arrastra para reordenar — próximamente. Por ahora se muestran en el orden de subida.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center">
          <p className="text-sm text-neutral-400">
            Aún no hay fotos. Sube la primera para que aparezca en la invitación.
          </p>
        </div>
      )}
    </div>
  );
}
