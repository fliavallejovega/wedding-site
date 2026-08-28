"use client";

import { useState } from "react";
import { useReveal } from "@/hooks/use-reveal";
import { ParallaxSection } from "@/components/invitations/parallax-section";
import { GalleryLightbox } from "./gallery-lightbox";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface GalleryPreviewSectionProps {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

type Photo = { id: string; url: string; caption: string | null; display_order: number };

export function GalleryPreviewSection({ content, variant }: GalleryPreviewSectionProps) {
  const ref = useReveal();
  const photos = (content.gallery_photos ?? []) as Photo[];
  // Editorial galleries breathe — show a generous but curated set.
  const shown = photos.slice(0, variant === "b" ? 6 : 7);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const openByPhoto = (photo: Photo) => {
    const idx = shown.findIndex((p) => p.id === photo.id);
    if (idx >= 0) setLightboxIndex(idx);
  };

  const lightbox =
    lightboxIndex !== null ? (
      <GalleryLightbox
        photos={shown}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    ) : null;

  // Fallback when no photos uploaded yet — feature the cover image alone.
  if (shown.length === 0) {
    if (!content.cover_image_url) return null;
    return (
      <section ref={ref} className="w-full px-6 py-28 sm:py-40">
        <GalleryHeading />
        <div className="mx-auto mt-12 w-full max-w-md overflow-hidden" data-reveal-fade>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={content.cover_image_url}
            alt="Foto de portada"
            className="cinematic-zoom w-full object-cover aspect-[3/4]"
          />
        </div>
      </section>
    );
  }

  // Split into two columns; the right column is offset down for magazine rhythm.
  const left = shown.filter((_, i) => i % 2 === 0);
  const right = shown.filter((_, i) => i % 2 === 1);
  // Alternate portrait / landscape aspect ratios for editorial variety.
  const aspect = (globalIndex: number) =>
    globalIndex % 3 === 0 ? "aspect-[3/4]" : globalIndex % 3 === 1 ? "aspect-[4/5]" : "aspect-[4/3]";

  return (
    <section ref={ref} className="w-full px-6 py-28 sm:py-40">
      <GalleryHeading />

      <div className="mx-auto mt-16 grid w-full max-w-5xl grid-cols-2 gap-3 sm:gap-6">
        <div className="flex flex-col gap-3 sm:gap-6">
          {left.map((p) => {
            const gi = shown.indexOf(p);
            return (
              <ParallaxSection key={p.id} speed={0.04}>
                <PhotoCard photo={p} aspect={aspect(gi)} onOpen={openByPhoto} />
              </ParallaxSection>
            );
          })}
        </div>
        <div className="flex flex-col gap-3 sm:gap-6 pt-10 sm:pt-20">
          {right.map((p) => {
            const gi = shown.indexOf(p);
            return (
              <ParallaxSection key={p.id} speed={0.07}>
                <PhotoCard photo={p} aspect={aspect(gi)} onOpen={openByPhoto} />
              </ParallaxSection>
            );
          })}
        </div>
      </div>

      {photos.length > shown.length && (
        <p
          className="mt-16 text-center text-[10px] tracking-[0.4em] uppercase"
          style={{ color: "var(--text-muted)", fontFamily: "var(--font-sans)" }}
          data-reveal
        >
          Y muchos momentos más
        </p>
      )}

      {lightbox}
    </section>
  );
}

function GalleryHeading() {
  return (
    <div className="text-center">
      <p
        className="text-[11px] tracking-[0.5em] uppercase mb-6"
        style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
        data-reveal
      >
        Una historia en imágenes
      </p>
      <h2
        className="fade-up-slow"
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "clamp(2.6rem, 8vw, 5rem)",
          lineHeight: 1,
          color: "var(--heading)",
        }}
      >
        Galería
      </h2>
    </div>
  );
}

function PhotoCard({
  photo,
  aspect,
  onOpen,
}: {
  photo: Photo;
  aspect: string;
  onOpen: (photo: Photo) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(photo)}
      className={`group relative block w-full overflow-hidden ${aspect}`}
      aria-label={photo.caption ?? "Ampliar foto"}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.url}
        alt={photo.caption ?? "Foto de la boda"}
        className="h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
      />
      {/* Premium hover wash + caption */}
      <span
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background:
            "linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.45) 100%)",
        }}
      />
      {photo.caption && (
        <span
          className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-left text-[11px] tracking-[0.18em] uppercase text-white opacity-0 translate-y-2 transition-all duration-700 group-hover:opacity-100 group-hover:translate-y-0"
          style={{ fontFamily: "var(--font-sans)" }}
        >
          {photo.caption}
        </span>
      )}
    </button>
  );
}
