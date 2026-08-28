"use client";

import { useTransition } from "react";
import { Loader2, Upload, Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { logAudioDebug } from "@/lib/admin/debug-audio-upload";
import { toast } from "sonner";

interface AudioUploadFieldProps {
  name: string;
  label: string;
  description?: string;
  /** Resolved URL from normalized content + parent drafts (controlled). */
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}

export function AudioUploadField({
  name,
  label,
  description,
  value,
  onChange,
  disabled,
}: AudioUploadFieldProps) {
  const [isPending, startTransition] = useTransition();

  function uploadFile(file: File) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/upload/audio", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      logAudioDebug("AudioUploadField upload response", {
        name,
        status: res.status,
        body: data,
      });
      if (!res.ok) {
        toast.error(data.error ?? "No se pudo subir el audio.");
        return;
      }
      if (data.url) {
        logAudioDebug("AudioUploadField commit URL", { name, url: data.url });
        onChange(data.url);
        toast.success(
          "Audio subido a almacenamiento. Pulsa «Guardar contenido» abajo para persistirlo en la invitación."
        );
      } else {
        logAudioDebug("AudioUploadField missing url in JSON", { name, data });
        toast.error("El servidor no devolvió una URL de audio.");
      }
    });
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`${name}_manual`}>{label}</Label>
      {description && (
        <p className="text-xs text-neutral-500 leading-relaxed">{description}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="inline-flex">
          <input
            type="file"
            accept="audio/mpeg,audio/wav,audio/mp4,.mp3,.wav,.m4a"
            className="sr-only"
            disabled={disabled || isPending}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) {
                logAudioDebug("AudioUploadField file selected", {
                  name,
                  fileName: f.name,
                  fileType: f.type,
                  fileSize: f.size,
                });
                void uploadFile(f);
              }
            }}
          />
          <span
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-200 bg-white text-sm cursor-pointer hover:bg-neutral-50"
            style={{ pointerEvents: disabled || isPending ? "none" : undefined }}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Subir MP3 / audio
          </span>
        </label>
      </div>

      <div className="flex gap-2 items-start">
        <Link2 className="h-4 w-4 mt-2.5 text-neutral-400 shrink-0" />
        <div className="flex-1 space-y-1">
          <Input
            id={`${name}_manual`}
            value={value}
            onChange={(e) => {
              const next = e.target.value;
              logAudioDebug("AudioUploadField input change", { name, len: next.length });
              onChange(next);
            }}
            disabled={disabled}
            placeholder="https://…/archivo.mp3"
            className="font-mono text-sm"
          />
          <p className="text-[10px] text-neutral-400">
            Puedes pegar una URL pública en lugar de subir archivo.
          </p>
        </div>
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 mt-1"
            disabled={disabled}
            onClick={() => onChange("")}
            aria-label="Quitar audio"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      {value ? (
        <audio controls className="w-full max-w-md mt-2 h-9" src={value} />
      ) : null}
    </div>
  );
}
