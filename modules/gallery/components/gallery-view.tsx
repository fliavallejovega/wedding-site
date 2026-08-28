"use client";

import { useState } from "react";
import { GalleryGrid, type GalleryGridImage } from "./gallery-grid";
import { UploadDialog } from "./upload-dialog";
import { ImageLightbox } from "./image-lightbox";

interface RawImage {
  id: string;
  url: string;
  caption: string | null;
  width?: number | null;
  height?: number | null;
}

interface GalleryViewProps {
  images: RawImage[];
  moderationEnabled: boolean;
  publicUploadsEnabled: boolean;
  isAuthenticated: boolean;
  galleryTitle?: string;
  gallerySubtitle?: string;
  accentColor?: string;
  weddingEventId?: string;
}

export function GalleryView({
  images: initialImages,
  moderationEnabled,
  publicUploadsEnabled,
  isAuthenticated,
  galleryTitle = "Galería",
  gallerySubtitle = "",
  accentColor = "#c9a96e",
  weddingEventId,
}: GalleryViewProps) {
  const [images, setImages] = useState<GalleryGridImage[]>(
    initialImages.map((img) => ({
      id: img.id,
      url: img.url,
      caption: img.caption,
      width: img.width ?? null,
      height: img.height ?? null,
    }))
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<GalleryGridImage | null>(null);

  const canUpload = isAuthenticated || publicUploadsEnabled;

  function handleUploaded(newImage: GalleryGridImage) {
    // Only prepend immediately if moderation is OFF (image will be approved)
    if (!moderationEnabled) {
      setImages((prev) => [newImage, ...prev]);
    }
  }

  return (
    <main
      className="min-h-screen"
      style={{ backgroundColor: "#0c0c0c" }}
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 px-4 py-4 flex items-center justify-between"
        style={{ backgroundColor: "rgba(12,12,12,0.9)", backdropFilter: "blur(8px)", borderBottom: "1px solid #1a1a1a" }}
      >
        <div>
          <h1
            className="font-[family-name:--font-cormorant] text-2xl font-light tracking-wide"
            style={{ color: "#f0ece4" }}
          >
            {galleryTitle}
          </h1>
          {gallerySubtitle && (
            <p className="text-xs mt-0.5" style={{ color: "#a89880" }}>
              {gallerySubtitle}
            </p>
          )}
          {moderationEnabled && (
            <p className="text-xs" style={{ color: "#6b6055" }}>
              Las fotos son revisadas antes de aparecer
            </p>
          )}
        </div>
        <p className="text-xs" style={{ color: "#4a4540" }}>
          {images.length} {images.length === 1 ? "foto" : "fotos"}
        </p>
      </header>

      {/* ── Grid ───────────────────────────────────────────── */}
      <div className="px-2 pt-3 pb-32">
        {images.length === 0 ? (
          <EmptyState
            canUpload={canUpload}
            onUploadClick={() => setDialogOpen(true)}
            accentColor={accentColor}
          />
        ) : (
          <GalleryGrid images={images} onImageClick={setLightboxImage} />
        )}
      </div>

      {/* ── Upload FAB ─────────────────────────────────────── */}
      {canUpload && (
        <button
          onClick={() => setDialogOpen(true)}
          className="fixed bottom-6 right-5 z-40 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-xl transition-transform active:scale-95 hover:scale-110"
          style={{ backgroundColor: accentColor, color: "#0c0c0c" }}
          aria-label="Subir foto"
        >
          +
        </button>
      )}

      {/* ── Upload dialog ──────────────────────────────────── */}
      <UploadDialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        moderationEnabled={moderationEnabled}
        isAuthenticated={isAuthenticated}
        weddingEventId={weddingEventId}
        onUploaded={handleUploaded}
      />

      {/* ── Lightbox ───────────────────────────────────────── */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </main>
  );
}

function EmptyState({
  canUpload,
  onUploadClick,
  accentColor = "#c9a96e",
}: {
  canUpload: boolean;
  onUploadClick: () => void;
  accentColor?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-8 text-center">
      <p className="text-5xl mb-6 opacity-30">📷</p>
      <h2
        className="font-[family-name:--font-cormorant] text-2xl font-light mb-2"
        style={{ color: "#f0ece4" }}
      >
        Aún no hay fotos
      </h2>
      <p className="text-sm mb-8" style={{ color: "#6b6055" }}>
        {canUpload
          ? "¡Sé el primero en compartir un momento especial!"
          : "Las fotos del día aparecerán aquí."}
      </p>
      {canUpload && (
          <button
            onClick={onUploadClick}
            className="px-8 py-3 rounded-full text-sm font-medium transition-all"
            style={{ backgroundColor: accentColor, color: "#0c0c0c" }}
          >
            Subir la primera foto
          </button>
        )}
    </div>
  );
}
