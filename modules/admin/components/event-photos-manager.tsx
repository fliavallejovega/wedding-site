"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addEventPhotoAction,
  deleteEventPhotoAction,
} from "@/modules/admin/actions/event-content";

type Photo = { id: string; url: string; caption: string | null };

export function EventPhotosManager({
  weddingEventId,
  photos,
}: {
  weddingEventId: string;
  photos: Photo[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("url", url);
    fd.set("caption", caption);
    startTransition(async () => {
      const res = await addEventPhotoAction(weddingEventId, fd);
      if ("error" in res) {
        toast.error(res.error);
      } else {
        toast.success("Foto añadida.");
        setUrl("");
        setCaption("");
        router.refresh();
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteEventPhotoAction(id);
      if ("error" in res) toast.error(res.error);
      else {
        toast.success("Foto eliminada.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {photos.length === 0 && (
          <p className="text-sm text-neutral-500">
            Sin fotos. La galería caerá a la global si está vacía.
          </p>
        )}
        {photos.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.caption ?? ""} className="h-12 w-12 rounded object-cover" />
            <div className="flex-1 min-w-0">
              <p className="truncate text-xs text-neutral-600">{p.caption || p.url}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isPending}
              onClick={() => remove(p.id)}
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ))}
      </div>

      <form onSubmit={add} className="space-y-3 rounded-lg border border-neutral-200 p-4">
        <div className="space-y-1.5">
          <Label htmlFor="photo-url">URL de la foto</Label>
          <Input id="photo-url" value={url} onChange={(e) => setUrl(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="photo-caption">Descripción (opcional)</Label>
          <Input id="photo-caption" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </div>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Añadir foto
        </Button>
      </form>
    </div>
  );
}
