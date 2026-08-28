"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
// Alias: `Image` a secas sombrearía el constructor global que usa processFileInput.
import NextImage from "next/image";
import { Download, Loader2, SwitchCamera, X, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ImageLightbox } from "@/modules/gallery/components/image-lightbox";
import { cn } from "@/lib/utils";
import type { GuestHubGalleryImage } from "@/modules/guest/queries/guest-hub";
import { buildPostcard, getCaptureDateLabel } from "@/lib/gallery/postcard";
import { useBrowserBackToClose } from "@/hooks/use-browser-back-to-close";

type GalleryPhoto = GuestHubGalleryImage;

/** Debe coincidir con `aspect-ratio` de .mem-gallery-postcard__inner en hub.css. */
const VIEWFINDER_ASPECT = 4 / 3;
type UploadState = "idle" | "processing" | "preview" | "uploading";

const MONTHS_ES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"] as const;

function formatPhotoDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_ES[d.getMonth()]} · ${d.getFullYear()}`;
}

/**
 * Anchos reales de la miniatura: la rejilla son 2 columnas por debajo de 480 px
 * y 3 por encima, dentro de un contenedor que tope en 760 px. Sin `sizes`,
 * next/image pediría el tamaño de pantalla completo.
 */
const GRID_SIZES = "(min-width: 1024px) 250px, (min-width: 480px) 33vw, 50vw";

function PhotoCard({
  photo,
  onOpen,
  onDownload,
}: {
  photo: GalleryPhoto;
  onOpen: (p: GalleryPhoto) => void;
  onDownload: (p: GalleryPhoto) => void;
}) {
  const dateStr = photo.created_at ? formatPhotoDate(photo.created_at) : null;
  const alt = photo.caption || `Foto de ${photo.uploader_name ?? "invitado"}`;
  return (
    <div className="mem-gallery-photo" onClick={() => onOpen(photo)}>
      {/* La postal original pesa ~850 KB y aquí se ve a ~250 px: servirla tal
          cual eran decenas de MB por invitado. next/image entrega WebP al
          tamaño real. Si faltan dimensiones (filas antiguas) volvemos al <img>
          normal, que no necesita width/height. */}
      {photo.width && photo.height ? (
        <NextImage
          src={photo.url}
          alt={alt}
          width={photo.width}
          height={photo.height}
          sizes={GRID_SIZES}
          quality={65}
          className="mem-gallery-photo__img"
          loading="lazy"
        />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={photo.url}
          alt={alt}
          className="mem-gallery-photo__img"
          loading="lazy"
        />
      )}
      {photo.source === "bingo" && (
        <span className="mem-gallery-photo__bingo-tag" aria-label="Foto de bingo">BINGO</span>
      )}
      {photo.uploader_name && (
        <div className="mem-gallery-photo__credit">
          <span className="mem-gallery-photo__credit-name">{photo.uploader_name}</span>
          {dateStr && <span className="mem-gallery-photo__credit-date">{dateStr}</span>}
        </div>
      )}
      <button
        type="button"
        className="mem-gallery-photo__download"
        aria-label="Descargar Foto"
        onClick={(e) => {
          e.stopPropagation();
          onDownload(photo);
        }}
      >
        <Download size={14} strokeWidth={2} />
      </button>
    </div>
  );
}

function PhotoGrid({
  photos,
  onOpen,
  onDownload,
}: {
  photos: GalleryPhoto[];
  onOpen: (p: GalleryPhoto) => void;
  onDownload: (p: GalleryPhoto) => void;
}) {
  if (photos.length === 0) return null;
  return (
    <div className="mem-gallery-grid">
      {photos.map((p) => (
        <PhotoCard key={p.id} photo={p} onOpen={onOpen} onDownload={onDownload} />
      ))}
    </div>
  );
}

export function MemHubGallery({
  weddingEventId,
  initialImages,
  initialPrivateImages,
  inviteType,
  uploaderName,
  accentColor,
  title,
  enabled,
}: {
  weddingEventId: string;
  initialImages: GalleryPhoto[];
  initialPrivateImages: GalleryPhoto[];
  inviteType: "a" | "b";
  uploaderName: string;
  accentColor: string;
  title: string;
  enabled: boolean;
}) {
  const [images, setImages] = useState<GalleryPhoto[]>(initialImages);
  const [privateImages, setPrivateImages] = useState<GalleryPhoto[]>(initialPrivateImages);
  const [pendingQueue, setPendingQueue] = useState<GalleryPhoto[]>([]);
  const [uploaders, setUploaders] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string>("");
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadError, setUploadError] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [flashOn, setFlashOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  /** Permiso de cámara denegado: mostramos explicación + salida por galería. */
  const [cameraBlocked, setCameraBlocked] = useState(false);
  /** Moderación activa: la foto queda pendiente y no aparece todavía. */
  const [moderationNotice, setModerationNotice] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const myPendingUrlsRef = useRef(new Set<string>());

  // Real-time subscription + presence
  //
  // El socket va autenticado a propósito: .subscribe() se lanzaba antes de que
  // la sesión se hidratara desde las cookies, así que el WebSocket se conectaba
  // como `anon`. Aquí no se notaba porque gallery_images tiene una política
  // pública que acepta anon… pero esa política exige gallery_tier = 'a', de
  // modo que las fotos del Party Mode NUNCA llegaban en vivo a los invitados
  // tipo B. Con el JWT puesto, Realtime evalúa la política de authenticated y
  // el tier b también fluye.
  useEffect(() => {
    const supabase = createClient();
    let ch: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      await supabase.realtime.setAuth(session?.access_token ?? null);
      if (cancelled) return;

      const channel = supabase.channel(`gallery-collab-${weddingEventId}`, {
        config: { presence: { key: uploaderName } },
      });
      ch = channel;
      channelRef.current = channel;

      channel
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "gallery_images", filter: "status=eq.approved" },
        (payload) => {
          const row = payload.new as {
            id: string;
            url: string;
            caption: string | null;
            uploader_name: string | null;
            gallery_tier: "a" | "b";
            source: string;
            wedding_event_id: string | null;
            width: number | null;
            height: number | null;
            created_at: string | null;
          };
          // Mismo criterio que la consulta inicial del servidor (.eq(wedding_event_id)):
          // si no coincide el evento, la foto no pertenece a esta pestaña.
          if (row.wedding_event_id !== weddingEventId) return;
          // Red de seguridad en cliente. La barrera real es la RLS de
          // gallery_images (migración 063): sin ella, Realtime entregaba las
          // filas tier 'b' a los invitados tipo A aunque no se pintaran.
          if (inviteType === "a" && row.gallery_tier === "b") return;
          const photo: GalleryPhoto = {
            id: row.id,
            url: row.url,
            caption: row.caption,
            uploader_name: row.uploader_name,
            gallery_tier: row.gallery_tier,
            source: row.source ?? "gallery",
            wedding_event_id: row.wedding_event_id,
            width: row.width,
            height: row.height,
            created_at: row.created_at,
          };

          if (myPendingUrlsRef.current.has(row.url)) {
            // Own upload — add directly, no banner needed
            myPendingUrlsRef.current.delete(row.url);
            if (photo.gallery_tier === "a") {
              setImages((prev) =>
                prev.some((p) => p.id === photo.id) ? prev : [photo, ...prev],
              );
            } else {
              setPrivateImages((prev) =>
                prev.some((p) => p.id === photo.id) ? prev : [photo, ...prev],
              );
            }
          } else {
            // Someone else's photo → show banner
            setPendingQueue((q) =>
              q.some((existing) => existing.id === photo.id) ? q : [photo, ...q],
            );
          }
        },
      )
      .on("presence", { event: "sync" }, () => {
        type PresenceState = { name: string; uploading: boolean };
        const state = channel.presenceState<PresenceState>();
        const active = Object.values(state)
          .flat()
          .filter((p: PresenceState) => p.uploading && p.name !== uploaderName)
          .map((p: PresenceState) => p.name);
        setUploaders(active);
      })
      .subscribe();
    })();

    return () => {
      cancelled = true;
      if (ch) supabase.removeChannel(ch);
      channelRef.current = null;
    };
  }, [uploaderName, inviteType, weddingEventId]);

  // El stream vive en un ref, así que ni el desmontaje del componente (cambiar
  // de pestaña con la cámara abierta) ni un re-render lo limpiaban: la cámara
  // seguía encendida en segundo plano. `stopStreamRef` evita meter stopStream
  // en las dependencias del efecto.
  const stopStreamRef = useRef<() => void>(() => {});
  useEffect(() => () => stopStreamRef.current(), []);

  // Reengancha el stream al <video> cuando el elemento aparece después de que
  // startStream ya haya resuelto (caso "Repetir": el <video> solo se monta al
  // volver a uploadState === "idle").
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || video.srcObject === stream) return;
    video.srcObject = stream;
    if (video.readyState >= 2) setVideoReady(true);
    void video.play().catch(() => {});
  });

  // Bloquea el scroll del documento mientras el modal está abierto: en iOS el
  // fondo sigue desplazándose por debajo de un overlay position:fixed.
  useEffect(() => {
    if (!cameraOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [cameraOpen]);

  const flushQueue = useCallback(() => {
    setPendingQueue((q) => {
      const tierA = q.filter((p) => p.gallery_tier === "a");
      const tierB = q.filter((p) => p.gallery_tier === "b");
      setImages((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...tierA.filter((p) => !seen.has(p.id)), ...prev];
      });
      if (inviteType === "b") {
        setPrivateImages((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...tierB.filter((p) => !seen.has(p.id)), ...prev];
        });
      }
      return [];
    });
  }, [inviteType]);

  async function startStream(mode: "environment" | "user") {
    // Cascade: try progressively simpler constraints for older iPhones/iPads/Android
    const attempts: MediaStreamConstraints[] = [
      { video: { facingMode: mode, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false },
      { video: { facingMode: mode }, audio: false },
      { video: true, audio: false },
    ];
    let stream: MediaStream | undefined;
    for (const constraints of attempts) {
      try { stream = await navigator.mediaDevices.getUserMedia(constraints); break; }
      catch { continue; }
    }
    if (!stream) throw new Error("no camera");

    streamRef.current = stream;
    if (videoRef.current) {
      const video = videoRef.current;
      video.srcObject = stream;
      // `canplay` puede haberse disparado ya (o no dispararse en algunos
      // Android); `loadedmetadata` + una comprobación de readyState cubren el
      // hueco para que el obturador no se quede deshabilitado para siempre.
      video.oncanplay = () => setVideoReady(true);
      video.onloadedmetadata = () => setVideoReady(true);
      video.onplaying = () => setVideoReady(true);
      await video.play().catch(() => {});
      if (video.readyState >= 2) setVideoReady(true);
    }
    // Check torch support — only rear camera supports it
    const track = stream.getVideoTracks()[0];
    const caps = (track as MediaStreamTrack & { getCapabilities?: () => Record<string, unknown> }).getCapabilities?.() ?? {};
    setTorchSupported(mode === "environment" && "torch" in caps);
    setFlashOn(false);
  }

  async function toggleFlash() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !flashOn;
    try {
      await (track as MediaStreamTrack & { applyConstraints(c: { advanced: Array<Record<string, unknown>> }): Promise<void> })
        .applyConstraints({ advanced: [{ torch: next }] });
      setFlashOn(next);
    } catch { /* torch failed — ignore */ }
  }

  async function openCamera() {
    setCameraOpen(true);
    setCapturedBlob(null);
    setCapturedPreview("");
    setUploadError("");
    setCameraBlocked(false);
    try {
      await startStream(facingMode);
    } catch (err) {
      stopStream();
      const name = (err as { name?: string }).name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        // Permiso denegado: el modal se queda abierto con la explicación y el
        // atajo a la galería (antes se ponía el mensaje pero no se renderizaba
        // en este estado, así que el invitado veía un visor negro sin más).
        setCameraBlocked(true);
        setUploadError("Permite El Acceso A La Cámara En Los Ajustes Del Navegador.");
      } else {
        setCameraOpen(false);
        fileInputRef.current?.click();
      }
    }
  }

  async function flipCamera() {
    const next: "environment" | "user" =
      facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    stopStream();
    try {
      await startStream(next);
    } catch {
      // device has only one camera — revert silently
      setFacingMode(facingMode);
      try { await startStream(facingMode); } catch { /* ignore */ }
    }
  }

  function stopStream() {
    // Turn off torch before stopping tracks
    const track = streamRef.current?.getVideoTracks()[0];
    if (track && flashOn) {
      (track as MediaStreamTrack & { applyConstraints(c: { advanced: Array<Record<string, unknown>> }): Promise<void> })
        .applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setFlashOn(false);
    setTorchSupported(false);
    setVideoReady(false);
  }
  stopStreamRef.current = stopStream;

  function closeCamera() {
    stopStream();
    setCameraOpen(false);
    setCapturedBlob(null);
    setCapturedPreview("");
    setUploadState("idle");
    setUploadError("");
    setCameraBlocked(false);
  }

  useBrowserBackToClose(cameraOpen, closeCamera);

  function resolvedAccentColor(): string {
    const css = getComputedStyle(document.documentElement)
      .getPropertyValue("--accent")
      .trim();
    return css || accentColor;
  }

  async function captureFromVideo() {
    const video = videoRef.current;
    // Guard: video must have at least one decoded frame (readyState >= HAVE_CURRENT_DATA)
    if (!video || video.readyState < 2) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;
    setUploadState("processing");
    // Build postcard FIRST while the stream is still live (iOS Safari discards the
    // last frame immediately on track.stop(), so drawImage would capture nothing).
    const blob = await buildPostcard(
      video, w, h, uploaderName, resolvedAccentColor(), undefined, VIEWFINDER_ASPECT,
    );
    stopStream();
    if (blob) {
      setCapturedBlob(blob);
      setCapturedPreview(URL.createObjectURL(blob));
      setUploadState("preview");
    } else {
      setUploadState("idle");
      setUploadError("No Pudimos Preparar La Postal. Intenta De Nuevo.");
    }
  }

  async function processFileInput(file: File) {
    setCameraOpen(true);
    setUploadError("");

    if (!file.type.startsWith("image/")) {
      setUploadState("idle");
      setUploadError("Ese Archivo No Es Una Imagen.");
      return;
    }

    setUploadState("processing");
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    // Sin onerror ni timeout, un archivo que el navegador no sabe decodificar
    // (típico: un .heic elegido desde la galería en Android) dejaba la promesa
    // colgada para siempre y el modal atascado en "Preparando Tu Postal…".
    const decoded = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), 20_000);
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = objectUrl;
    });

    if (!decoded || !img.naturalWidth || !img.naturalHeight) {
      URL.revokeObjectURL(objectUrl);
      setUploadState("idle");
      setUploadError("No Pudimos Leer Esa Foto. Prueba Con Otra O Usa La Cámara.");
      return;
    }

    const blob = await buildPostcard(img, img.naturalWidth, img.naturalHeight, uploaderName, resolvedAccentColor());
    URL.revokeObjectURL(objectUrl);
    if (blob) {
      setCapturedBlob(blob);
      setCapturedPreview(URL.createObjectURL(blob));
      setUploadState("preview");
    } else {
      setUploadState("idle");
      setUploadError("No Pudimos Preparar La Postal. Intenta De Nuevo.");
    }
  }

  async function uploadPhoto() {
    if (!capturedBlob) return;
    setUploadState("uploading");
    setUploadError("");

    await channelRef.current?.track({ name: uploaderName, uploading: true });

    const fd = new FormData();
    fd.set("file", capturedBlob, "photo.jpg");
    fd.set("prefix", "gallery");
    fd.set("uploader_name", uploaderName);
    fd.set("wedding_event_id", weddingEventId);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || "Error Al Subir");
      }
      const uploadResult = (await res.json()) as {
        id: string | null;
        url: string;
        key: string;
        status?: "pending" | "approved";
        gallery_tier?: "a" | "b";
        created_at?: string;
        width?: number | null;
        height?: number | null;
      };
      myPendingUrlsRef.current.add(uploadResult.url);
      await channelRef.current?.track({ name: uploaderName, uploading: false });

      // La foto se pinta al instante en lugar de esperar al evento de Realtime:
      // en el salón el WebSocket puede no llegar nunca y el invitado creía que
      // la subida había fallado (y volvía a subirla). El dedupe por id evita
      // que se duplique cuando Realtime sí entrega el INSERT después.
      if (uploadResult.id && uploadResult.status !== "pending") {
        const tier: "a" | "b" = uploadResult.gallery_tier === "b" ? "b" : "a";
        const optimistic: GalleryPhoto = {
          id: uploadResult.id,
          url: uploadResult.url,
          caption: null,
          uploader_name: uploaderName,
          gallery_tier: tier,
          source: "gallery",
          wedding_event_id: weddingEventId,
          width: uploadResult.width ?? null,
          height: uploadResult.height ?? null,
          created_at: uploadResult.created_at ?? new Date().toISOString(),
        };
        const add = (prev: GalleryPhoto[]) =>
          prev.some((p) => p.id === optimistic.id) ? prev : [optimistic, ...prev];
        if (tier === "b" && inviteType === "b") setPrivateImages(add);
        else if (tier === "a") setImages(add);
      }

      if (capturedPreview) URL.revokeObjectURL(capturedPreview);
      if (uploadResult.status === "pending") {
        setModerationNotice(true);
      }
      closeCamera();
    } catch (err) {
      await channelRef.current?.track({ name: uploaderName, uploading: false });
      setUploadError(err instanceof Error ? err.message : "Error Al Subir. Intenta De Nuevo.");
      setUploadState("preview");
    }
  }

  function downloadPhoto(photo: GalleryPhoto) {
    const fileName = `boda-blei-davo-${photo.id.slice(0, 8)}.jpg`;
    // Same-origin proxy returns Content-Disposition: attachment — triggers an
    // immediate download on every platform without losing the user-gesture context.
    const proxyUrl = `/api/download?url=${encodeURIComponent(photo.url)}&name=${encodeURIComponent(fileName)}`;
    const a = document.createElement("a");
    a.href = proxyUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Flat ordered list used by the lightbox navigator
  const allDisplayPhotos = [
    ...images,
    ...(inviteType === "b" ? privateImages : []),
  ];

  function openLightbox(photo: GalleryPhoto) {
    const idx = allDisplayPhotos.findIndex((p) => p.id === photo.id);
    if (idx !== -1) setLightboxIndex(idx);
  }

  const lightboxPhoto = lightboxIndex !== null ? (allDisplayPhotos[lightboxIndex] ?? null) : null;
  const lightboxImg = lightboxPhoto
    ? { id: lightboxPhoto.id, url: lightboxPhoto.url, caption: lightboxPhoto.caption, width: lightboxPhoto.width, height: lightboxPhoto.height }
    : null;

  const canGoPrev = lightboxIndex !== null && lightboxIndex > 0;
  const canGoNext = lightboxIndex !== null && lightboxIndex < allDisplayPhotos.length - 1;

  function lightboxPrev() {
    setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i));
  }
  function lightboxNext() {
    setLightboxIndex((i) => (i !== null && i < allDisplayPhotos.length - 1 ? i + 1 : i));
  }

  if (!enabled) {
    return (
      <div className="mem-hub-panel flex flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-[13px] tracking-[0.28em] uppercase mb-3"
          style={{ fontFamily: "var(--font-body)", color: "var(--accent)" }}>
          Próximamente
        </p>
        <h2 className="text-2xl mb-3" style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}>
          {title}
        </h2>
        <p className="text-sm max-w-xs" style={{ fontFamily: "var(--font-body)", color: "var(--text-muted)" }}>
          La Galería Compartida Estará Disponible Más Cerca Del Gran Día.
        </p>
      </div>
    );
  }

  return (
    <div className="mem-gallery-live pb-28">
      {/* ── New photos banner ── */}
      {pendingQueue.length > 0 && (
        <button
          type="button"
          className="mem-gallery-banner"
          onClick={flushQueue}
        >
          Ver {pendingQueue.length} Foto{pendingQueue.length !== 1 ? "s" : ""} Nueva{pendingQueue.length !== 1 ? "s" : ""}
        </button>
      )}

      {/* ── Aviso de moderación ── */}
      {moderationNotice && (
        <button
          type="button"
          className="mem-gallery-notice"
          onClick={() => setModerationNotice(false)}
        >
          ¡Foto Recibida! Aparecerá En Cuanto La Aprueben.
        </button>
      )}

      {/* ── Uploaders presence ── */}
      {uploaders.length > 0 && (
        <p className="mem-gallery-presence">
          {uploaders.join(", ")} está{uploaders.length > 1 ? "n" : ""} subiendo una foto…
        </p>
      )}

      {/* ── Gallery A ── */}
      <div className="px-3 pt-4 pb-2">
        <p className="tracking-[0.22em] uppercase mb-3"
          style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)", fontSize: "13px" }}>
          {title}
        </p>
        {images.length === 0 ? (
          <p className="text-center py-8"
            style={{ color: "var(--text-muted)", fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>
            Aún No Hay Fotos. ¡Sé El Primero En Compartir Un Momento!
          </p>
        ) : (
          <PhotoGrid photos={images} onOpen={openLightbox} onDownload={downloadPhoto} />
        )}
      </div>

      {/* ── Gallery B (type_b only) ── */}
      {inviteType === "b" && (
        <div className="mem-gallery-private">
          <div className="mem-gallery-private__header">
            <span className="mem-gallery-private__label">Party Mode</span>
            <span className="mem-gallery-private__ornament" aria-hidden>✦</span>
          </div>
          {privateImages.length === 0 ? (
            <p className="text-center py-6 px-4"
              style={{ color: "var(--text-muted)", fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>
              Las Fotos Del Party Mode Aparecerán Aquí Cuando Esté Activo.
            </p>
          ) : (
            <div className="px-3">
              <PhotoGrid photos={privateImages} onOpen={openLightbox} onDownload={downloadPhoto} />
            </div>
          )}
        </div>
      )}

      {/* ── Camera FAB ── */}
      <button
        type="button"
        className="mem-gallery-fab"
        onClick={openCamera}
        aria-label="Tomar O Subir Una Foto"
      >
        <span>Subir Foto</span>
      </button>

      {/* ── File inputs ── */}
      {/* Camera fallback (when getUserMedia fails) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFileInput(file);
          e.target.value = "";
        }}
      />
      {/* Gallery picker (explicit user action) */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) processFileInput(file);
          e.target.value = "";
        }}
      />

      {/* ── Camera / preview modal — rendered via portal to escape overflow-y:auto
           clipping on iOS Safari (position:fixed inside overflow:auto is clipped) ── */}
      {cameraOpen && typeof document !== "undefined" && createPortal(
        <div className="mem-gallery-modal" role="dialog" aria-label="Cámara">
          <button type="button" className="mem-gallery-modal__close" onClick={closeCamera} aria-label="Cerrar">
            <X size={20} />
          </button>

          {/* ── Loading: postcard is being baked ── */}
          {uploadState === "processing" && (
            <div className="mem-gallery-loading">
              <div className="mem-gallery-loading__ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-boda.svg" className="mem-gallery-loading__logo" alt="" aria-hidden />
              </div>
              <p className="mem-gallery-loading__text">Preparando Tu Postal…</p>
            </div>
          )}

          {/* ── Cámara bloqueada por permisos: explicación + salida por galería ── */}
          {uploadState === "idle" && cameraBlocked && (
            <>
              <p className="mem-gallery-error">{uploadError}</p>
              <button
                type="button"
                className="mem-gallery-gallery-btn"
                onClick={() => galleryInputRef.current?.click()}
              >
                Subir Desde Galería
              </button>
            </>
          )}

          {/* ── Camera live feed inside postcard frame ── */}
          {uploadState === "idle" && !cameraBlocked && (
            <>
              <div className="mem-gallery-postcard">
                <div className="mem-gallery-postcard__inner">
                  <video
                    ref={videoRef}
                    className="mem-gallery-video"
                    autoPlay
                    playsInline
                    muted
                  />
                </div>
                <div className="mem-gallery-postcard__footer" aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo-boda.svg"
                    className="mem-gallery-postcard__logo"
                    alt=""
                    aria-hidden
                  />
                  <span className="mem-gallery-postcard__date">
                    {getCaptureDateLabel().toUpperCase()}
                  </span>
                  <span className="mem-gallery-postcard__author">{uploaderName}</span>
                </div>
              </div>
              <div className="mem-gallery-modal__controls">
                {torchSupported ? (
                  <button
                    type="button"
                    className={cn("mem-gallery-flash-btn", flashOn && "mem-gallery-flash-btn--on")}
                    onClick={toggleFlash}
                    aria-label={flashOn ? "Apagar Flash" : "Encender Flash"}
                    aria-pressed={flashOn}
                  >
                    <Zap size={18} />
                  </button>
                ) : (
                  <div className="mem-gallery-modal__ctrl-space" />
                )}
                <button
                  type="button"
                  className="mem-gallery-capture-btn"
                  onClick={captureFromVideo}
                  disabled={!videoReady}
                  aria-label="Capturar Foto"
                />
                <button
                  type="button"
                  className="mem-gallery-flip-btn"
                  onClick={flipCamera}
                  aria-label="Cambiar Cámara"
                >
                  <SwitchCamera size={20} />
                </button>
              </div>
              {uploadError && <p className="mem-gallery-error">{uploadError}</p>}
              <button
                type="button"
                className="mem-gallery-gallery-btn"
                onClick={() => galleryInputRef.current?.click()}
              >
                Subir Desde Galería
              </button>
            </>
          )}

          {/* Preview: baked postcard image (frame already applied by canvas) */}
          {(uploadState === "preview" || uploadState === "uploading") && capturedPreview && (
            <>
              <div className="mem-gallery-postcard mem-gallery-postcard--preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={capturedPreview}
                  alt="Vista previa de la postal"
                  className="mem-gallery-preview"
                />
              </div>
              {uploadError && (
                <p className="mem-gallery-error">{uploadError}</p>
              )}
              <div className="mem-gallery-modal__actions">
                <button
                  type="button"
                  className="mem-gallery-modal__retake"
                  onClick={() => {
                    if (capturedPreview) URL.revokeObjectURL(capturedPreview);
                    setCapturedBlob(null);
                    setCapturedPreview("");
                    setUploadState("idle");
                    openCamera();
                  }}
                  disabled={uploadState === "uploading"}
                >
                  Repetir
                </button>
                <button
                  type="button"
                  className="mem-gallery-modal__upload"
                  onClick={uploadPhoto}
                  disabled={uploadState === "uploading"}
                >
                  {uploadState === "uploading" ? (
                    <><Loader2 size={16} className="mem-gallery-spin" /> Subiendo…</>
                  ) : (
                    "Subir Foto"
                  )}
                </button>
              </div>
            </>
          )}
        </div>,
        document.body
      )}

      {/* ── Lightbox ── */}
      {lightboxImg && (
        <ImageLightbox
          image={lightboxImg}
          onClose={() => setLightboxIndex(null)}
          onPrev={canGoPrev ? lightboxPrev : undefined}
          onNext={canGoNext ? lightboxNext : undefined}
          onDownload={lightboxPhoto ? () => downloadPhoto(lightboxPhoto) : undefined}
        />
      )}
    </div>
  );
}
