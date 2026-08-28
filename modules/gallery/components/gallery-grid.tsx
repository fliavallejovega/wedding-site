"use client";

export interface GalleryGridImage {
  id: string;
  url: string;
  caption: string | null;
  width: number | null;
  height: number | null;
}

interface GalleryGridProps {
  images: GalleryGridImage[];
  onImageClick: (image: GalleryGridImage) => void;
}

export function GalleryGrid({ images, onImageClick }: GalleryGridProps) {
  if (images.length === 0) return null;

  return (
    <div
      style={{
        columns: "2",
        columnGap: "6px",
      }}
      className="sm:[column-count:3] w-full"
    >
      {images.map((img) => (
        <GalleryItem key={img.id} image={img} onClick={onImageClick} />
      ))}
    </div>
  );
}

function GalleryItem({
  image,
  onClick,
}: {
  image: GalleryGridImage;
  onClick: (image: GalleryGridImage) => void;
}) {
  return (
    <div
      className="break-inside-avoid mb-1.5 sm:mb-2 relative group cursor-pointer overflow-hidden rounded-lg"
      onClick={() => onClick(image)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.url}
        alt={image.caption ?? "Wedding photo"}
        loading="lazy"
        decoding="async"
        className="w-full h-auto block transition-transform duration-500 group-hover:scale-105"
        style={{
          aspectRatio:
            image.width && image.height
              ? `${image.width}/${image.height}`
              : undefined,
          backgroundColor: "#1a1a1a",
        }}
      />
      {/* Hover overlay */}
      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />
      {/* Caption on hover */}
      {image.caption && (
        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <p className="text-white text-xs leading-tight line-clamp-2">
            {image.caption}
          </p>
        </div>
      )}
    </div>
  );
}
