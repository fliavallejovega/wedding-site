"use client";

import { useState, useRef } from "react";
import { Upload, X, Loader2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface CoverImageUploadProps {
  fieldName?: string;
  initialUrl?: string;
  value?: string;
  onChange?: (url: string) => void;
  label?: string;
  disabled?: boolean;
  hint?: string;
}

export function CoverImageUpload({
  fieldName = "cover_image_url",
  initialUrl = "",
  value,
  onChange,
  label = "Imagen de portada",
  disabled = false,
  hint,
}: CoverImageUploadProps) {
  const [internalUrl, setInternalUrl] = useState(initialUrl);
  const url = value ?? internalUrl;

  function setUrl(next: string) {
    if (onChange) onChange(next);
    else setInternalUrl(next);
  }
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Solo se aceptan imágenes.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("prefix", "media");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error al subir imagen");
      setUrl(json.url);
      toast.success("Imagen subida.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
  }

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-neutral-700">{label}</label>
      {hint ? <p className="text-[11px] text-neutral-400 -mt-1">{hint}</p> : null}

      {/* Hidden form input — carries the URL for form submission */}
      {!onChange ? <input type="hidden" name={fieldName} value={url} /> : null}

      {url ? (
        /* Preview */
        <div className="relative rounded-xl overflow-hidden border border-neutral-200 group" style={{ maxHeight: 280 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Portada" className="w-full object-cover" style={{ maxHeight: 280 }} />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 gap-3">
            <label
              className={`flex items-center gap-1.5 px-3 py-2 bg-white rounded-lg text-xs font-medium text-neutral-700 shadow ${
                disabled ? "opacity-50 pointer-events-none" : "cursor-pointer hover:bg-neutral-100"
              }`}
              htmlFor={`${fieldName}-file`}
            >
              <Upload className="h-3.5 w-3.5" />
              Cambiar
            </label>
            <button
              type="button"
              onClick={() => setUrl("")}
              disabled={disabled}
              className="flex items-center gap-1.5 px-3 py-2 bg-white rounded-lg text-xs font-medium text-red-600 cursor-pointer hover:bg-red-50 shadow disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Quitar
            </button>
          </div>
          <input
            id={`${fieldName}-file`}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleChange}
            ref={fileRef}
          />
        </div>
      ) : (
        /* Drop zone */
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onClick={() => !uploading && !disabled && fileRef.current?.click()}
          className={`relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed transition-colors p-8 ${
            disabled
              ? "opacity-50 cursor-not-allowed border-neutral-200 bg-neutral-50"
              : isDragOver
                ? "border-neutral-500 bg-neutral-100 cursor-pointer"
                : "border-neutral-200 bg-neutral-50 hover:border-neutral-400 hover:bg-white cursor-pointer"
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="h-8 w-8 text-neutral-400 animate-spin" />
              <p className="text-sm text-neutral-500">Subiendo imagen…</p>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shadow-sm">
                <ImageIcon className="h-6 w-6 text-neutral-400" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-neutral-700">
                  {isDragOver ? "Suelta la imagen aquí" : "Arrastra o haz clic para subir"}
                </p>
                <p className="text-xs text-neutral-400 mt-1">JPG, PNG, WebP · máx. 10 MB</p>
              </div>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            className="hidden"
            onChange={handleChange}
            disabled={uploading || disabled}
          />
        </div>
      )}

      {/* URL fallback — allow pasting a URL directly */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-px bg-neutral-200" />
        <span className="text-[10px] text-neutral-400 uppercase tracking-wider">o pega una URL</span>
        <div className="flex-1 h-px bg-neutral-200" />
      </div>
      <input
        type="url"
        placeholder="https://..."
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        disabled={disabled}
        className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400 disabled:opacity-50"
      />
    </div>
  );
}
