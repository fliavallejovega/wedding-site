"use client";

import { useCallback, useEffect, useRef } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { useBrowserBackToClose } from "@/hooks/use-browser-back-to-close";

export type LightboxPhoto = { id: string; url: string; caption: string | null };

/**
 * Accessible fullscreen gallery lightbox. No external libraries.
 * - Escape / X to close, arrow keys + on-screen chevrons to navigate
 * - Swipe (touchstart/touchend) on mobile
 * - Focus trap + body scroll lock while open
 */
export function GalleryLightbox({
  photos,
  index,
  onClose,
  onNavigate,
}: {
  photos: LightboxPhoto[];
  index: number;
  onClose: () => void;
  onNavigate: (next: number) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStartX = useRef<number | null>(null);

  useBrowserBackToClose(true, onClose);

  const count = photos.length;
  const prev = useCallback(() => onNavigate((index - 1 + count) % count), [index, count, onNavigate]);
  const next = useCallback(() => onNavigate((index + 1) % count), [index, count, onNavigate]);

  // Keyboard: Escape, arrows, and a minimal focus trap (Tab cycles within dialog).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "Tab") {
        const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
          "button, [href], [tabindex]:not([tabindex='-1'])"
        );
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, prev, next]);

  // Lock body scroll while open; restore on close.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const photo = photos[index];
  if (!photo) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Galería"
      className="fixed inset-0 z-[60] flex items-center justify-center motion-safe:animate-[fadeIn_0.3s_ease_forwards]"
      style={{
        backgroundColor: "rgba(0,0,0,0.92)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
      }}
      onClick={onClose}
      onTouchStart={(e) => {
        touchStartX.current = e.changedTouches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (Math.abs(dx) > 50) {
          if (dx > 0) prev();
          else next();
        }
        touchStartX.current = null;
      }}
    >
      <button
        ref={closeRef}
        type="button"
        aria-label="Cerrar"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-4 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-white opacity-60 hover:opacity-100 hover:bg-white/10 hover:scale-110 transition-all duration-300"
      >
        <X className="h-6 w-6" />
      </button>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Anterior"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-2 sm:left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 hover:scale-110 transition-all duration-300"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button
            type="button"
            aria-label="Siguiente"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-2 sm:right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 hover:scale-110 transition-all duration-300"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        </>
      )}

      <figure
        key={index}
        className="lightbox-figure max-w-[92vw] max-h-[88vh] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.url}
          alt={photo.caption ?? "Foto de la boda"}
          className="max-w-[92vw] max-h-[82vh] object-contain rounded-sm shadow-2xl"
        />
        {photo.caption && (
          <figcaption className="mt-3 text-center text-xs tracking-wide text-white/70">
            {photo.caption}
          </figcaption>
        )}
        {count > 1 && (
          <p className="mt-1 text-[11px] tabular-nums text-white/40">
            {index + 1} / {count}
          </p>
        )}
      </figure>
    </div>
  );
}
