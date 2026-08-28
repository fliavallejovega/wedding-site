"use client";

import { useRef, useState } from "react";
import type { GalleryGridImage } from "./gallery-grid";

const MAX_FILE_MB = parseInt(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? "10", 10) || 10;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic"];

interface UploadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  moderationEnabled: boolean;
  isAuthenticated: boolean;
  weddingEventId?: string;
  onUploaded: (image: GalleryGridImage) => void;
}

type UploadState =
  | { phase: "idle" }
  | { phase: "selected"; file: File; preview: string }
  | { phase: "uploading"; progress: number }
  | { phase: "success"; moderated: boolean }
  | { phase: "error"; message: string };

export function UploadDialog({
  isOpen,
  onClose,
  moderationEnabled,
  isAuthenticated,
  weddingEventId,
  onUploaded,
}: UploadDialogProps) {
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [caption, setCaption] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  if (!isOpen) return null;

  function handleClose() {
    // Cancel in-flight request
    if (xhrRef.current && state.phase === "uploading") {
      xhrRef.current.abort();
    }
    setState({ phase: "idle" });
    setCaption("");
    setUploaderName("");
    onClose();
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation
    if (!ALLOWED_TYPES.includes(file.type)) {
      setState({ phase: "error", message: "Formato no soportado. Usa JPG, PNG, WebP, GIF o HEIC." });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setState({ phase: "error", message: `El archivo supera el límite de ${MAX_FILE_MB} MB.` });
      return;
    }

    const preview = URL.createObjectURL(file);
    setState({ phase: "selected", file, preview });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setState({ phase: "error", message: "Formato no soportado. Usa JPG, PNG, WebP, GIF o HEIC." });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setState({ phase: "error", message: `El archivo supera el límite de ${MAX_FILE_MB} MB.` });
      return;
    }
    const preview = URL.createObjectURL(file);
    setState({ phase: "selected", file, preview });
  }

  function handleUpload() {
    if (state.phase !== "selected") return;
    const file = state.file;
    const previewUrl = state.preview;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("prefix", "gallery");
    if (weddingEventId) formData.append("wedding_event_id", weddingEventId);
    if (caption.trim()) formData.append("caption", caption.trim());
    if (!isAuthenticated && uploaderName.trim()) {
      formData.append("uploader_name", uploaderName.trim());
    }

    setState({ phase: "uploading", progress: 0 });

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setState({ phase: "uploading", progress: Math.round((e.loaded / e.total) * 100) });
      }
    };

    xhr.onload = () => {
      let body: {
        id?: string | null;
        url?: string;
        key?: string;
        error?: string;
        width?: number | null;
        height?: number | null;
      } = {};
      try { body = JSON.parse(xhr.responseText); } catch {}

      if (xhr.status === 201 && body.url && body.key) {
        // El id real de gallery_images (no la key de R2) es lo que identifica
        // la fila, así que la copia optimista coincide con lo que devuelve el
        // servidor en la siguiente carga.
        onUploaded({
          id: body.id ?? body.key,
          url: body.url,
          caption: caption.trim() || null,
          width: body.width ?? null,
          height: body.height ?? null,
        });
        URL.revokeObjectURL(previewUrl);
        setState({ phase: "success", moderated: moderationEnabled });
      } else {
        setState({ phase: "error", message: body.error ?? "Error al subir. Intenta de nuevo." });
      }
    };

    xhr.onerror = () => {
      setState({ phase: "error", message: "Error de conexión. Verifica tu internet." });
    };

    xhr.onabort = () => {
      setState({ phase: "idle" });
    };

    xhr.open("POST", "/api/upload");
    xhr.send(formData);
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
        onClick={state.phase !== "uploading" ? handleClose : undefined}
      />

      {/* Dialog */}
      <div
        className="fixed z-50 inset-x-4 bottom-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-md"
        role="dialog"
        aria-modal="true"
        aria-label="Subir foto"
      >
        <div
          className="rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6"
          style={{ backgroundColor: "#1a1814", border: "1px solid #2a2520" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <h2
              className="font-[family-name:--font-cormorant] text-xl font-light"
              style={{ color: "#f0ece4" }}
            >
              Compartir un momento
            </h2>
            {state.phase !== "uploading" && (
              <button
                onClick={handleClose}
                className="w-11 h-11 flex items-center justify-center rounded-full transition-colors"
                style={{ color: "#a89880" }}
                aria-label="Cerrar"
              >
                ✕
              </button>
            )}
          </div>

          {/* Success state */}
          {state.phase === "success" && (
            <div className="text-center py-6">
              <p className="text-3xl mb-4">✓</p>
              <p
                className="font-[family-name:--font-cormorant] text-xl font-light mb-2"
                style={{ color: "#f0ece4" }}
              >
                {state.moderated ? "Foto enviada" : "Foto publicada"}
              </p>
              <p className="text-sm" style={{ color: "#a89880" }}>
                {state.moderated
                  ? "Aparecerá en la galería una vez aprobada."
                  : "Ya está visible en la galería."}
              </p>
              <button
                onClick={handleClose}
                className="mt-6 px-6 py-2 rounded-full text-sm transition-all"
                style={{ backgroundColor: "#c9a96e", color: "#0c0c0c" }}
              >
                Cerrar
              </button>
            </div>
          )}

          {/* Error state */}
          {state.phase === "error" && (
            <div className="text-center py-4">
              <p className="text-2xl mb-3">⚠</p>
              <p className="text-sm mb-4" style={{ color: "#e57373" }}>
                {state.message}
              </p>
              <button
                onClick={() => setState({ phase: "idle" })}
                className="px-6 py-2 rounded-full text-sm"
                style={{ border: "1px solid #c9a96e", color: "#c9a96e" }}
              >
                Intentar de nuevo
              </button>
            </div>
          )}

          {/* Upload form */}
          {(state.phase === "idle" || state.phase === "selected" || state.phase === "uploading") && (
            <div className="space-y-4">
              {/* Drop zone / preview */}
              {state.phase === "idle" ? (
                <div
                  className="relative border-2 border-dashed rounded-xl flex flex-col items-center justify-center py-10 cursor-pointer transition-colors"
                  style={{ borderColor: "#3a3530" }}
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <p className="text-3xl mb-3">📷</p>
                  <p className="text-sm font-medium" style={{ color: "#f0ece4" }}>
                    Toca para elegir una foto
                  </p>
                  <p className="text-xs mt-1" style={{ color: "#6b6055" }}>
                    JPG, PNG, WebP, GIF · hasta {MAX_FILE_MB} MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/heic"
                    className="sr-only"
                    onChange={handleFileSelect}
                  />
                </div>
              ) : state.phase === "selected" ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={state.preview}
                    alt="Preview"
                    className="w-full max-h-56 object-cover rounded-xl"
                  />
                  <button
                    onClick={() => {
                      URL.revokeObjectURL(state.preview);
                      setState({ phase: "idle" });
                    }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center text-xs"
                    style={{ backgroundColor: "rgba(0,0,0,0.6)", color: "#fff" }}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                /* uploading preview */
                <div className="relative">
                  <div className="w-full h-40 rounded-xl" style={{ backgroundColor: "#2a2520" }} />
                  <div className="absolute inset-x-4 bottom-4">
                    {/* Progress bar */}
                    <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: "#3a3530" }}>
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{ width: `${state.progress}%`, backgroundColor: "#c9a96e" }}
                      />
                    </div>
                    <p className="text-xs mt-2 text-center" style={{ color: "#a89880" }}>
                      Subiendo… {state.progress}%
                    </p>
                  </div>
                </div>
              )}

              {/* Caption */}
              {state.phase !== "uploading" && (
                <input
                  type="text"
                  maxLength={200}
                  placeholder="Añade un mensaje (opcional)"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full rounded-lg px-4 py-3 text-sm outline-none placeholder-[#6b6055]"
                  style={{
                    backgroundColor: "#2a2520",
                    color: "#f0ece4",
                    border: "1px solid #3a3530",
                  }}
                />
              )}

              {/* Uploader name (public only) */}
              {!isAuthenticated && state.phase !== "uploading" && (
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Tu nombre (opcional)"
                  value={uploaderName}
                  onChange={(e) => setUploaderName(e.target.value)}
                  className="w-full rounded-lg px-4 py-3 text-sm outline-none placeholder-[#6b6055]"
                  style={{
                    backgroundColor: "#2a2520",
                    color: "#f0ece4",
                    border: "1px solid #3a3530",
                  }}
                />
              )}

              {/* Submit button */}
              {state.phase === "selected" && (
                <button
                  onClick={handleUpload}
                  className="w-full py-3 rounded-xl font-medium text-sm transition-opacity active:opacity-80"
                  style={{ backgroundColor: "#c9a96e", color: "#0c0c0c" }}
                >
                  Compartir foto
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
