"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CheckCircle2, Loader2, SwitchCamera, Trophy, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { buildPostcard, getCaptureDateLabel } from "@/lib/gallery/postcard";
import { cn } from "@/lib/utils";
import { useBrowserBackToClose } from "@/hooks/use-browser-back-to-close";
import { completeBingoChallengeAction } from "@/modules/bingo/actions/bingo";
import type { GuestHubBingo, BingoLeaderboardEntry } from "@/modules/bingo/queries/bingo";
import type { BingoChallenge } from "@/types/database";
import { WeddingLogoMark } from "./wedding-logo-mark";

type UploadState = "idle" | "processing" | "preview" | "uploading";

/** Debe coincidir con `aspect-ratio` de .mem-gallery-postcard__inner en hub.css. */
const VIEWFINDER_ASPECT = 4 / 3;

type Props = {
  bingo: GuestHubBingo;
  guestId: string;
  guestName: string;
  uploaderName: string;
  weddingEventId: string;
  inviteType: "a" | "b";
  isPartyMode: boolean;
};

export function MemHubBingo({
  bingo,
  guestId,
  uploaderName,
  weddingEventId,
  inviteType,
  isPartyMode,
}: Props) {
  const showPageProgress = inviteType === "b" && isPartyMode;
  const [page, setPage] = useState(0);
  // completedIds: settled completed challenges — shows back face statically
  const [completedIds, setCompletedIds] = useState<Set<string>>(
    new Set(bingo.completedChallengeIds)
  );
  // flippingIds: currently playing the coin flip animation (cell starts from front face)
  const [flippingIds, setFlippingIds] = useState<Set<string>>(new Set());
  // photosByChallengeId: maps challenge_id → photo_url for the guest's own completions
  const [photosByChallengeId, setPhotosByChallengeId] = useState<Record<string, string>>(
    bingo.completedPhotosByChallengeId
  );
  // viewingPhoto: lightbox for a completed reto's photo
  const [viewingPhoto, setViewingPhoto] = useState<{
    url: string;
    challengeText: string;
    challengeId: string;
  } | null>(null);
  useBrowserBackToClose(Boolean(viewingPhoto), () => setViewingPhoto(null));
  const [leaderboard, setLeaderboard] = useState<BingoLeaderboardEntry[]>(bingo.leaderboard);

  // Camera state
  const [previewChallenge, setPreviewChallenge] = useState<BingoChallenge | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string>("");
  const [uploadError, setUploadError] = useState<string>("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [flashOn, setFlashOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [frontFlashEnabled, setFrontFlashEnabled] = useState(false);
  const [frontFlashActive, setFrontFlashActive] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [, startTransition] = useTransition();

  const cameraOpen = activeChallengeId !== null;
  const currentPage = bingo.pages[page];
  const pageCount = bingo.pages.length;

  // ── Swipe entre cartones ────────────────────────────────────────────────────
  // Bloqueo de eje: hasta que el gesto no se declara horizontal no tocamos
  // nada, así el scroll vertical y los toques en las casillas siguen intactos.
  const SWIPE_THRESHOLD = 56;
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [slideFrom, setSlideFrom] = useState<"left" | "right" | null>(null);
  const touchRef = useRef<{ x: number; y: number; axis: "x" | "y" | null }>({
    x: 0, y: 0, axis: null,
  });

  function goToPage(next: number, from: "left" | "right") {
    if (next < 0 || next >= pageCount || next === page) return;
    setSlideFrom(from);
    setPage(next);
  }

  function onSwipeStart(e: React.TouchEvent) {
    if (pageCount < 2 || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY, axis: null };
    setDragging(true);
  }

  function onSwipeMove(e: React.TouchEvent) {
    if (!dragging || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchRef.current.x;
    const dy = t.clientY - touchRef.current.y;

    if (touchRef.current.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      touchRef.current.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (touchRef.current.axis !== "x") return;

    // Rebote en los extremos: se puede arrastrar, pero cuesta.
    const enElBorde = (page === 0 && dx > 0) || (page === pageCount - 1 && dx < 0);
    setDragX(enElBorde ? dx / 3.5 : dx);
  }

  function onSwipeEnd() {
    if (!dragging) return;
    setDragging(false);
    const dx = dragX;
    setDragX(0);
    if (touchRef.current.axis !== "x") return;
    if (dx <= -SWIPE_THRESHOLD) goToPage(page + 1, "right");
    else if (dx >= SWIPE_THRESHOLD) goToPage(page - 1, "left");
  }

  const totalChallenges = bingo.pages.reduce((n, p) => n + p.challenges.length, 0);
  const activeChallenge = cameraOpen
    ? bingo.pages.flatMap((p) => p.challenges).find((c) => c.id === activeChallengeId) ?? null
    : null;
  const challengeIdSet = useMemo(
    () => new Set(bingo.pages.flatMap((p) => p.challenges.map((c) => c.id))),
    [bingo.pages]
  );

  // ── Realtime leaderboard ────────────────────────────────────────────────────
  //
  // El socket TIENE que ir autenticado. createClient() devuelve un cliente
  // nuevo y .subscribe() se ejecutaba de inmediato, antes de que la sesión se
  // hidratara desde las cookies, así que el WebSocket se conectaba como `anon`.
  // La única política de lectura de bingo_completions es TO authenticated, de
  // modo que Realtime descartaba cada fila y la Tabla de Honor no se movía
  // nunca. (La galería parecía funcionar solo porque gallery_images tiene
  // además una política pública que sí acepta anon.)
  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      await supabase.realtime.setAuth(session?.access_token ?? null);
      if (cancelled) return;

      channel = supabase
      .channel(`bingo-completions-live-${weddingEventId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bingo_completions" },
        (payload) => {
          const row = payload.new as {
            guest_id: string;
            guest_name: string;
            challenge_id: string;
            photo_url: string | null;
          };
          if (!challengeIdSet.has(row.challenge_id)) return;
          if (row.guest_id === guestId) {
            // Add to settled set — coin flip is triggered separately by uploadAndComplete
            setCompletedIds((prev) => new Set([...prev, row.challenge_id]));
            if (row.photo_url) {
              setPhotosByChallengeId((prev) => ({ ...prev, [row.challenge_id]: row.photo_url! }));
            }
          }
          setLeaderboard((prev) => {
            const existing = prev.find((e) => e.guestId === row.guest_id);
            let next: BingoLeaderboardEntry[];
            if (existing) {
              next = prev.map((e) =>
                e.guestId === row.guest_id ? { ...e, completions: e.completions + 1 } : e
              );
            } else {
              next = [
                ...prev,
                { guestId: row.guest_id, guestName: row.guest_name, completions: 1, bingoRows: 0 },
              ];
            }
            // El servidor devuelve solo el top 10; sin recortar aquí, la tabla
            // iba creciendo con cada invitado nuevo y con ~100 personas
            // acababa listándolas a todas. Mismo criterio de orden que
            // buildLeaderboard: completados y, a igualdad, líneas de bingo.
            return next
              .sort((a, b) => b.completions - a.completions || b.bingoRows - a.bingoRows)
              .slice(0, 10);
          });
        }
      )
      .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [guestId, weddingEventId, challengeIdSet]);

  // ── Stream helpers ──────────────────────────────────────────────────────────
  // Sin esto, salir de la pestaña Bingo con la cámara abierta dejaba el stream
  // vivo (led de cámara encendido y batería consumiéndose).
  const stopStreamRef = useRef<() => void>(() => {});
  useEffect(() => () => stopStreamRef.current(), []);

  function stopStream() {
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
  }

  async function startStream(mode: "environment" | "user") {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: mode, width: { ideal: 2560 }, height: { ideal: 1920 } },
      audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
    }
    const track = stream.getVideoTracks()[0];
    const caps = (track as MediaStreamTrack & { getCapabilities?: () => Record<string, unknown> }).getCapabilities?.() ?? {};
    setTorchSupported(mode === "environment" && "torch" in caps);
    setFlashOn(false);
  }

  stopStreamRef.current = stopStream;

  async function toggleFlash() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !flashOn;
    try {
      await (track as MediaStreamTrack & { applyConstraints(c: { advanced: Array<Record<string, unknown>> }): Promise<void> })
        .applyConstraints({ advanced: [{ torch: next }] });
      setFlashOn(next);
    } catch { /* torch not available */ }
  }

  // ── Open camera (first time or redo on completed cell) ───────────────────────
  async function openCameraForChallenge(challenge: BingoChallenge) {
    setActiveChallengeId(challenge.id);
    setCapturedBlob(null);
    setCapturedPreview("");
    setUploadError("");
    setUploadState("idle");
    try {
      await startStream(facingMode);
    } catch {
      stopStream();
      setActiveChallengeId(null);
      fileInputRef.current?.setAttribute("data-challenge-id", challenge.id);
      fileInputRef.current?.click();
    }
  }

  async function flipCamera() {
    const next: "environment" | "user" = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    stopStream();
    try {
      await startStream(next);
    } catch {
      setFacingMode(facingMode);
      try { await startStream(facingMode); } catch { /* single camera */ }
    }
  }

  function closeCamera() {
    stopStream();
    setActiveChallengeId(null);
    setCapturedBlob(null);
    if (capturedPreview) URL.revokeObjectURL(capturedPreview);
    setCapturedPreview("");
    setUploadState("idle");
    setUploadError("");
  }

  useBrowserBackToClose(cameraOpen, closeCamera);

  function resolvedAccentColor(): string {
    return getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#8b7355";
  }

  // ── Capture from video ───────────────────────────────────────────────────────
  async function captureFromVideo() {
    const video = videoRef.current;
    // El vídeo necesita al menos un fotograma decodificado (readyState >= 2).
    if (!video || video.readyState < 2) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;

    if (facingMode === "user" && frontFlashEnabled) {
      // Front flash: show white overlay to illuminate subject, then capture
      setFrontFlashActive(true);
      await new Promise<void>((r) => setTimeout(r, 250));
    }
    setUploadState("processing");

    // La postal se construye ANTES de parar el stream: iOS Safari descarta el
    // último fotograma en cuanto se llama a track.stop(), así que hacerlo al
    // revés (como estaba) dejaba un recuadro en negro en el iPhone.
    const blob = await buildPostcard(
      video, w, h, uploaderName, resolvedAccentColor(), "BINGO", VIEWFINDER_ASPECT,
    );
    stopStream();
    setFrontFlashActive(false);

    if (blob) {
      setCapturedBlob(blob);
      setCapturedPreview(URL.createObjectURL(blob));
      setUploadState("preview");
    } else {
      setUploadState("idle");
      setUploadError("No Pudimos Preparar La Postal. Intenta De Nuevo.");
    }
  }

  // ── Process file input (fallback / gallery picker) ──────────────────────────
  async function processFileInput(file: File, challengeId?: string) {
    const cid = challengeId ?? activeChallengeId;
    if (!cid) return;
    if (!activeChallengeId) setActiveChallengeId(cid);
    if (!file.type.startsWith("image/")) {
      setUploadState("idle");
      setUploadError("Ese Archivo No Es Una Imagen.");
      return;
    }

    setUploadState("processing");
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    // Con solo `onload`, un archivo que el navegador no sabe decodificar (un
    // .heic desde la galería en Android) dejaba la promesa colgada y el modal
    // atascado en "procesando" para siempre.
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

    const blob = await buildPostcard(img, img.naturalWidth, img.naturalHeight, uploaderName, resolvedAccentColor(), "BINGO");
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

  // ── Upload + trigger coin flip ───────────────────────────────────────────────
  async function uploadAndComplete() {
    if (!capturedBlob || !activeChallengeId) return;
    const challengeId = activeChallengeId;
    setUploadState("uploading");
    setUploadError("");

    const fd = new FormData();
    fd.set("file", capturedBlob, "bingo.jpg");
    fd.set("prefix", "gallery");
    fd.set("uploader_name", uploaderName);
    fd.set("source", "bingo");
    fd.set("caption", "bingo");
    fd.set("wedding_event_id", weddingEventId);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error || "Error al subir");
      }
      const { url: photoUrl, id: galleryImageId } = (await res.json()) as { url: string; key: string; id: string | null };

      startTransition(async () => {
        const result = await completeBingoChallengeAction(challengeId, photoUrl, galleryImageId ?? undefined);
        if ("error" in result) {
          toast.error(result.error);
          setUploadState("preview");
          return;
        }
        if (capturedPreview) URL.revokeObjectURL(capturedPreview);
        closeCamera();
        // Record photo so tapping the completed cell shows the photo
        setPhotosByChallengeId((prev) => ({ ...prev, [challengeId]: photoUrl }));
        // Remove from settled set so coin flip starts from the front face,
        // then add to flipping set to trigger the animation.
        setCompletedIds((prev) => {
          const next = new Set(prev);
          next.delete(challengeId);
          return next;
        });
        setFlippingIds((prev) => new Set([...prev, challengeId]));
        toast.success("¡Reto completado!");
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Error al subir. Intenta de nuevo.");
      setUploadState("preview");
    }
  }

  return (
    <div className="mem-bingo">
      {/* ── Page tabs ── */}
      <div className="mem-bingo-pagenav">
        {bingo.pages.map((p, idx) => {
          const done = p.challenges.filter((c) => completedIds.has(c.id)).length;
          return (
            <button
              key={p.pageNumber}
              type="button"
              className={`mem-bingo-pagenav__btn${idx === page ? " mem-bingo-pagenav__btn--active" : ""}`}
              onClick={() => goToPage(idx, idx > page ? "right" : "left")}
            >
              <span className="mem-bingo-pagenav__num">{p.pageNumber}</span>
              {showPageProgress ? (
                <span className="mem-bingo-pagenav__done">
                  {done}/{p.challenges.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ── Etiqueta + rejilla: área deslizable ── */}
      <div
        className="mem-bingo-swipe"
        onTouchStart={onSwipeStart}
        onTouchMove={onSwipeMove}
        onTouchEnd={onSwipeEnd}
        onTouchCancel={onSwipeEnd}
      >
        <div
          className={`mem-bingo-swipe__track${dragging ? "" : " mem-bingo-swipe__track--settling"}`}
          style={dragX !== 0 ? { transform: `translate3d(${dragX}px,0,0)` } : undefined}
        >
      {/* ── Page label ── */}
      {currentPage && <p className="mem-bingo-page-label">{currentPage.label}</p>}

      {/* ── 3×3 Grid ── */}
      {currentPage && (
        <div
          key={page}
          className={`mem-bingo-grid${slideFrom ? ` mem-bingo-grid--from-${slideFrom}` : ""}`}
        >
          {currentPage.challenges.map((challenge) => {
            const done = completedIds.has(challenge.id);
            const flipping = flippingIds.has(challenge.id);
            const photoUrl = photosByChallengeId[challenge.id];

            function handleCellClick() {
              if (flipping) return;
              if (done && photoUrl) {
                setViewingPhoto({ url: photoUrl, challengeText: challenge.text, challengeId: challenge.id });
              } else {
                setPreviewChallenge(challenge);
              }
            }

            return (
              <button
                key={challenge.id}
                type="button"
                className={[
                  "mem-bingo-cell",
                  done && "mem-bingo-cell--done",
                  flipping && "mem-bingo-cell--flipping",
                ].filter(Boolean).join(" ")}
                onClick={handleCellClick}
                disabled={flipping}
              >
                <div
                  className="mem-bingo-cell__inner"
                  onAnimationEnd={(e) => {
                    if (e.animationName !== "bingo-coin-flip") return;
                    setFlippingIds((prev) => {
                      const next = new Set(prev);
                      next.delete(challenge.id);
                      return next;
                    });
                    setCompletedIds((prev) => new Set([...prev, challenge.id]));
                  }}
                >
                  {/* Front face: logo + challenge text */}
                  <div className="mem-bingo-cell__face mem-bingo-cell__face--front">
                    <WeddingLogoMark className="mem-bingo-cell__logo" />
                    <span className="mem-bingo-cell__text">{challenge.text}</span>
                  </div>
                  {/* Back face: completed state */}
                  <div className="mem-bingo-cell__face mem-bingo-cell__face--back">
                    <CheckCircle2 className="mem-bingo-cell__check" aria-hidden />
                    <span className="mem-bingo-cell__done-text">Reto Completado</span>
                    <span className="mem-bingo-cell__redo-hint">
                      {photoUrl ? "Ver Foto" : "Toca Para Rehacer"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

        </div>
      </div>

      {/* ── Page dots ── */}
      <div className="mem-bingo-dots">
        {bingo.pages.map((_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Página ${idx + 1}`}
            className={`mem-bingo-dot${idx === page ? " mem-bingo-dot--active" : ""}`}
            onClick={() => goToPage(idx, idx > page ? "right" : "left")}
          />
        ))}
      </div>

      {/* ── Leaderboard ── */}
      <BingoLeaderboard
        entries={leaderboard}
        guestId={guestId}
        totalChallenges={totalChallenges}
      />

      {/* ── Challenge preview modal ── */}
      {previewChallenge && !cameraOpen && (
        <div className="mem-bingo-preview-modal" role="dialog" aria-label="Reto De Bingo">
          <button
            type="button"
            className="mem-bingo-preview-modal__close"
            onClick={() => setPreviewChallenge(null)}
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
          <div className="mem-bingo-preview-modal__badge">BINGO</div>
          <p className="mem-bingo-preview-modal__text">{previewChallenge.text}</p>
          <button
            type="button"
            className="mem-bingo-preview-modal__cta"
            onClick={() => {
              const c = previewChallenge;
              setPreviewChallenge(null);
              openCameraForChallenge(c);
            }}
          >
            Hacer Reto
          </button>
        </div>
      )}

      {/* ── Front flash overlay ── */}
      {frontFlashActive && <div className="mem-bingo-front-flash" aria-hidden />}

      {/* ── File fallback — camera denied ── */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const cid = fileInputRef.current?.getAttribute("data-challenge-id") ?? undefined;
          if (file) processFileInput(file, cid);
          e.target.value = "";
        }}
      />
      {/* ── Gallery picker ── */}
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

      {/* ── Camera modal — same style as gallery ── */}
      {cameraOpen && (
        <div className="mem-gallery-modal" role="dialog" aria-label="Cámara De Bingo">
          <button
            type="button"
            className="mem-gallery-modal__close"
            onClick={closeCamera}
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>

          {activeChallenge && uploadState === "idle" && (
            <div className="mem-bingo-cam-label">
              <span className="mem-bingo-cam-label__badge">BINGO</span>
              <span className="mem-bingo-cam-label__text">{activeChallenge.text}</span>
            </div>
          )}

          {uploadState === "processing" && (
            <div className="mem-gallery-loading">
              <div className="mem-gallery-loading__ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-boda.svg" className="mem-gallery-loading__logo" alt="" aria-hidden />
              </div>
              <p className="mem-gallery-loading__text">Preparando Tu Postal…</p>
            </div>
          )}

          {uploadState === "idle" && (
            <>
              <div className="mem-gallery-postcard">
                <div className="mem-gallery-postcard__inner">
                  <video ref={videoRef} className="mem-gallery-video" autoPlay playsInline muted />
                </div>
                <div className="mem-gallery-postcard__footer" aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo-boda.svg" className="mem-gallery-postcard__logo" alt="" aria-hidden />
                  <span className="mem-gallery-postcard__date">
                    {getCaptureDateLabel().toUpperCase()}
                  </span>
                  <span className="mem-gallery-postcard__author">{uploaderName}</span>
                </div>
              </div>
              <div className="mem-gallery-modal__controls">
                {facingMode === "user" ? (
                  <button
                    type="button"
                    className={cn("mem-gallery-flash-btn", frontFlashEnabled && "mem-gallery-flash-btn--on")}
                    onClick={() => setFrontFlashEnabled((f) => !f)}
                    aria-label={frontFlashEnabled ? "Apagar Flash Frontal" : "Encender Flash Frontal"}
                    aria-pressed={frontFlashEnabled}
                  >
                    <Zap size={18} />
                  </button>
                ) : torchSupported ? (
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
                  aria-label="Capturar foto"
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
              <button
                type="button"
                className="mem-gallery-gallery-btn"
                onClick={() => galleryInputRef.current?.click()}
              >
                Subir Desde Galería
              </button>
            </>
          )}

          {(uploadState === "preview" || uploadState === "uploading") && capturedPreview && (
            <>
              <div className="mem-gallery-postcard mem-gallery-postcard--preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={capturedPreview} alt="Vista previa de la postal" className="mem-gallery-preview" />
              </div>
              {uploadError && <p className="mem-gallery-error">{uploadError}</p>}
              <div className="mem-gallery-modal__actions">
                <button
                  type="button"
                  className="mem-gallery-modal__retake"
                  onClick={() => {
                    if (capturedPreview) URL.revokeObjectURL(capturedPreview);
                    setCapturedBlob(null);
                    setCapturedPreview("");
                    setUploadState("idle");
                    startStream(facingMode).catch(() => {});
                  }}
                  disabled={uploadState === "uploading"}
                >
                  Repetir
                </button>
                <button
                  type="button"
                  className="mem-gallery-modal__upload"
                  onClick={uploadAndComplete}
                  disabled={uploadState === "uploading"}
                >
                  {uploadState === "uploading" ? (
                    <><Loader2 size={16} className="mem-gallery-spin" /> Subiendo…</>
                  ) : (
                    "¡Lo tengo!"
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Bingo photo viewer ── */}
      {viewingPhoto && (
        <div className="mem-bingo-photo-modal" role="dialog" aria-label="Foto Del Reto">
          <button
            type="button"
            className="mem-bingo-photo-modal__close"
            onClick={() => setViewingPhoto(null)}
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
          <div className="mem-bingo-photo-modal__badge">BINGO</div>
          <p className="mem-bingo-photo-modal__challenge">{viewingPhoto.challengeText}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={viewingPhoto.url}
            alt="Foto Del Reto"
            className="mem-bingo-photo-modal__img"
          />
          <button
            type="button"
            className="mem-bingo-photo-modal__redo"
            onClick={() => {
              const challenge = bingo.pages
                .flatMap((p) => p.challenges)
                .find((c) => c.id === viewingPhoto.challengeId);
              setViewingPhoto(null);
              if (challenge) openCameraForChallenge(challenge);
            }}
          >
            Rehacer Reto
          </button>
        </div>
      )}
    </div>
  );
}

function BingoLeaderboard({
  entries,
  guestId,
  totalChallenges,
}: {
  entries: BingoLeaderboardEntry[];
  guestId: string;
  totalChallenges: number;
}) {
  if (entries.length === 0) return null;
  const total = Math.max(totalChallenges, 1);

  return (
    <div className="mem-bingo-board">
      <div className="mem-bingo-board__head">
        <Trophy className="mem-bingo-board__trophy" aria-hidden />
        <p className="mem-bingo-board__title">Tabla De Honor</p>
        <span className="mem-bingo-board__live" aria-label="En vivo">
          <span className="mem-bingo-board__live-dot" />
          En Vivo
        </span>
      </div>
      <div className="mem-bingo-board__list">
        {entries.map((entry, idx) => {
          const isSelf = entry.guestId === guestId;
          const pct = Math.min(100, Math.round((entry.completions / total) * 100));
          return (
            <div
              key={entry.guestId}
              className={`mem-bingo-board__row${isSelf ? " mem-bingo-board__row--self" : ""}`}
            >
              <span className="mem-bingo-board__rank">{idx + 1}</span>
              <div className="mem-bingo-board__info">
                <p className="mem-bingo-board__name">
                  {entry.guestName}
                  {isSelf && <span className="mem-bingo-board__you">Tú</span>}
                </p>
                <div
                  className="mem-bingo-board__bar-wrap"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${entry.guestName}: ${pct}% de los cartones completados`}
                >
                  <div className="mem-bingo-board__bar" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="mem-bingo-board__score">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
