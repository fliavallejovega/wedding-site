"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle, Download, EyeOff, Loader2, Trash2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { updateImageStatusAction } from "@/modules/admin/actions/gallery";
import type { GalleryImageStatus } from "@/types/database";

const STATUS_STYLES: Record<GalleryImageStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-emerald-100 text-emerald-700",
  hidden: "bg-neutral-100 text-neutral-600",
  deleted: "bg-red-100 text-red-600",
};

interface GalleryImageCardProps {
  id: string;
  url: string;
  caption: string | null;
  status: GalleryImageStatus;
  uploaderName: string;
  createdAt: string;
  eventSlug?: string;
  /** 'b' = galería privada del Party Mode (solo la ven los invitados tipo B). */
  galleryTier?: "a" | "b";
}

export function GalleryImageCard({
  id,
  url,
  caption,
  status,
  uploaderName,
  createdAt,
  eventSlug,
  galleryTier = "a",
}: GalleryImageCardProps) {
  const [isPending, startTransition] = useTransition();
  const [isDownloading, setIsDownloading] = useState(false);

  function changeStatus(newStatus: GalleryImageStatus) {
    startTransition(async () => {
      const result = await updateImageStatusAction(id, newStatus, eventSlug);
      if ("error" in result) {
        toast.error(result.error);
      } else {
        toast.success(`Image marked as ${newStatus}.`);
      }
    });
  }

  async function downloadImage() {
    setIsDownloading(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      const extMatch = url.match(/\.(jpe?g|png|webp|heic)(\?|$)/i);
      const ext = extMatch?.[1]?.toLowerCase().replace("jpeg", "jpg") ?? "jpg";
      const safeName =
        uploaderName
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^\w\s-]/g, "")
          .trim()
          .replace(/\s+/g, "-")
          .toLowerCase() || "invitado";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `galeria-${safeName}-${id.slice(0, 8)}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast.success("Imagen descargada.");
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      toast.message("No se pudo descargar; se abrió en una nueva pestaña.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={caption ?? "Gallery photo"}
        className="w-full aspect-square object-cover"
        loading="lazy"
      />
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge className={`text-xs ${STATUS_STYLES[status]}`}>
              {status}
            </Badge>
            {galleryTier === "b" && (
              <Badge
                className="shrink-0 bg-violet-100 text-xs text-violet-700"
                title="Solo visible para invitados de tipo B"
              >
                Party
              </Badge>
            )}
          </div>
          <span className="shrink-0 text-xs text-neutral-400">
            {new Date(createdAt).toLocaleDateString()}
          </span>
        </div>
        {caption && (
          <p className="text-xs text-neutral-600 truncate">{caption}</p>
        )}
        <p className="flex items-center gap-1.5 text-xs text-neutral-600 min-w-0">
          <User className="h-3 w-3 shrink-0 text-neutral-400" aria-hidden />
          <span className="truncate" title={uploaderName}>
            {uploaderName}
          </span>
        </p>
        <div className="flex gap-1.5 pt-1">
          {status !== "approved" && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs flex-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              onClick={() => changeStatus("approved")}
              disabled={isPending || isDownloading}
            >
              <CheckCircle className="h-3 w-3 mr-1" />
              Approve
            </Button>
          )}
          {status !== "hidden" && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs flex-1"
              onClick={() => changeStatus("hidden")}
              disabled={isPending || isDownloading}
            >
              <EyeOff className="h-3 w-3 mr-1" />
              Hide
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs shrink-0"
            onClick={() => void downloadImage()}
            disabled={isPending || isDownloading}
            title="Descargar imagen"
          >
            {isDownloading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Download className="h-3 w-3" />
            )}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50"
            onClick={() => changeStatus("deleted")}
            disabled={isPending || isDownloading || status === "deleted"}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
