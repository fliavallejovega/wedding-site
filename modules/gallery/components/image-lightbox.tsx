"use client";

import { useEffect, useRef, useState } from "react";
import { useBrowserBackToClose } from "@/hooks/use-browser-back-to-close";
import type { GalleryGridImage } from "./gallery-grid";

/**
 * URL del optimizador de Next para la foto a pantalla completa. El original de
 * R2 ronda 850 KB y tardaba ~2,5 s en abrir; a 1920 px en WebP baja a ~150 KB
 * sin pérdida visible. El botón "Guardar foto" sigue descargando el original
 * por /api/download, así que la calidad de descarga no cambia.
 *
 * 1920 está en `deviceSizes` y 75 en `qualities` (next.config.ts); si se tocan
 * esos valores hay que mantenerlos alineados o el optimizador responde 400.
 */
function optimizedSrc(url: string): string {
  if (!/^https?:\/\//.test(url)) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=1920&q=75`;
}

interface LightboxProps {
  image: GalleryGridImage | null;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onDownload?: () => void;
}

export function ImageLightbox({ image, onClose, onPrev, onNext, onDownload }: LightboxProps) {
  useBrowserBackToClose(Boolean(image), onClose);

  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);
  // Si el optimizador falla por lo que sea, caemos al original en vez de
  // dejar la foto rota.
  const [useOriginal, setUseOriginal] = useState(false);

  const imageUrl = image?.url;
  useEffect(() => {
    setUseOriginal(false);
  }, [imageUrl]);

  useEffect(() => {
    if (!image) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape")     { onClose(); return; }
      if (e.key === "ArrowLeft")  { onPrev?.(); return; }
      if (e.key === "ArrowRight") { onNext?.(); }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [image, onClose, onPrev, onNext]);

  if (!image) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    if (Math.abs(deltaX) < 48) return;
    // Ignora los arrastres claramente verticales para no cambiar de foto
    // cuando el gesto era un scroll.
    if (Math.abs(deltaY) > Math.abs(deltaX)) return;
    if (deltaX > 0) onPrev?.();
    else            onNext?.();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center"
      style={{ backgroundColor: "rgba(0,0,0,0.95)" }}
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      role="dialog"
      aria-modal="true"
      aria-label="Foto ampliada"
    >
      {/* Close */}
      <button
        className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center rounded-full text-sm z-10 transition-colors"
        style={{ backgroundColor: "rgba(255,255,255,0.1)", color: "#fff" }}
        onClick={onClose}
        aria-label="Cerrar"
      >
        ✕
      </button>

      {/* Prev arrow */}
      {onPrev && (
        <button
          className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center"
          style={{
            width: "2.75rem", height: "2.75rem",
            borderRadius: "50%",
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.14)",
            color: "rgba(255,255,255,0.72)",
            fontSize: "1.2rem",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
          }}
          onClick={(e) => { e.stopPropagation(); onPrev(); }}
          aria-label="Foto anterior"
        >
          ‹
        </button>
      )}

      {/* Next arrow */}
      {onNext && (
        <button
          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex items-center justify-center"
          style={{
            width: "2.75rem", height: "2.75rem",
            borderRadius: "50%",
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.14)",
            color: "rgba(255,255,255,0.72)",
            fontSize: "1.2rem",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
          }}
          onClick={(e) => { e.stopPropagation(); onNext(); }}
          aria-label="Siguiente foto"
        >
          ›
        </button>
      )}

      {/* Image */}
      <div
        className="relative max-w-full flex flex-col items-center px-14"
        style={{ maxHeight: onDownload ? "calc(100dvh - 8rem)" : "100dvh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={useOriginal ? image.url : optimizedSrc(image.url)}
          alt={image.caption ?? "Wedding photo"}
          className="max-w-full object-contain rounded-lg shadow-2xl"
          style={{ maxHeight: onDownload ? "calc(100dvh - 8rem)" : "82vh" }}
          draggable={false}
          fetchPriority="high"
          onError={() => setUseOriginal(true)}
        />
        {image.caption && (
          <p
            className="mt-3 text-sm text-center max-w-sm leading-relaxed"
            style={{ color: "#a89880" }}
          >
            {image.caption}
          </p>
        )}
      </div>

      {/* Download button */}
      {onDownload && (
        <div
          className="absolute bottom-8 left-0 right-0 flex justify-center"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={(e) => { e.stopPropagation(); onDownload(); }}
            aria-label="Descargar foto"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.65rem 1.5rem",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              color: "rgba(255,255,255,0.88)",
              fontSize: "0.8rem",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              fontFamily: "Georgia, serif",
              cursor: "pointer",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Guardar foto
          </button>
        </div>
      )}

      {/* Swipe hint */}
      {!onDownload && (onPrev || onNext) && (
        <p
          className="absolute bottom-4 left-0 right-0 text-center text-xs pointer-events-none"
          style={{ color: "#3a3530" }}
        >
          Desliza para navegar · toca fuera para cerrar
        </p>
      )}
      {!onDownload && !onPrev && !onNext && (
        <p
          className="absolute bottom-4 left-0 right-0 text-center text-xs pointer-events-none"
          style={{ color: "#3a3530" }}
        >
          Toca fuera para cerrar
        </p>
      )}
    </div>
  );
}
