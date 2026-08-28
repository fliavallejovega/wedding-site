import type { InvitationPhoto } from "@/types/database";

export type MemoriesPhotoSection = "hero" | "torn_a" | "torn_b" | "rsvp";

export const MEMORIES_PHOTO_SECTIONS: MemoriesPhotoSection[] = [
  "hero",
  "torn_a",
  "torn_b",
  "rsvp",
];

export const MEMORIES_PHOTO_SECTION_LABELS: Record<
  MemoriesPhotoSection,
  { title: string; description: string }
> = {
  hero: {
    title: "Hero — carrusel de portada",
    description:
      "Fotos del carrusel principal bajo el titular. La imagen de portada (URL) se configura aparte.",
  },
  torn_a: {
    title: "Foto decorativa A",
    description: "Aparece después de Ceremonia / Fiesta en la invitación.",
  },
  torn_b: {
    title: "Foto decorativa B",
    description: "Aparece después del itinerario, antes del regalo.",
  },
  rsvp: {
    title: "RSVP — mini avatares",
    description: "Fotos pequeñas junto al formulario de confirmación.",
  },
};

function urlsFromSection(
  photos: InvitationPhoto[],
  section: MemoriesPhotoSection
): string[] {
  return photos
    .filter((p) => p.memories_section === section)
    .sort((a, b) => a.display_order - b.display_order)
    .map((p) => p.url)
    .filter(Boolean);
}

function hasAssignedSections(photos: InvitationPhoto[]): boolean {
  return photos.some((p) => p.memories_section != null);
}

/**
 * Fotos efectivas de un evento: por cada slot (hero/torn_a/torn_b/rsvp) usa las
 * fotos del evento si tiene alguna asignada; de lo contrario hereda las globales.
 * Si el evento no tiene fotos, hereda toda la galería global. Si las fotos del
 * evento son legacy (sin slot), se usan tal cual.
 */
export function mergeEventPhotosBySection(
  globalPhotos: InvitationPhoto[],
  eventPhotos: InvitationPhoto[]
): InvitationPhoto[] {
  if (eventPhotos.length === 0) return globalPhotos;
  if (!hasAssignedSections(eventPhotos)) return eventPhotos;

  const merged: InvitationPhoto[] = [];
  for (const section of MEMORIES_PHOTO_SECTIONS) {
    const eventSlot = eventPhotos.filter((p) => p.memories_section === section);
    const globalSlot = globalPhotos.filter((p) => p.memories_section === section);
    merged.push(...(eventSlot.length ? eventSlot : globalSlot));
  }
  // Conserva globales sin slot (legacy) solo si el evento no aporta ninguna sección.
  return merged;
}

/** Build image URL lists per Memories block; falls back to legacy rotation when unassigned. */
export function resolveMemoriesPhotoSets(
  coverImageUrl: string | null | undefined,
  photos: InvitationPhoto[]
): {
  heroImgs: string[];
  photoAImgs: string[];
  photoBImgs: string[];
  avatarImgs: string[];
} {
  if (!hasAssignedSections(photos)) {
    const gallery = photos.map((p) => p.url).filter(Boolean);
    const all = [coverImageUrl, ...gallery].filter(Boolean) as string[];
    if (!all.length) {
      return { heroImgs: [], photoAImgs: [], photoBImgs: [], avatarImgs: [] };
    }
    const rotate = (n: number) => all.map((_, i) => all[(i + n) % all.length]);
    return {
      heroImgs: rotate(0),
      photoAImgs: rotate(2),
      photoBImgs: rotate(4),
      avatarImgs: rotate(1),
    };
  }

  const heroGallery = urlsFromSection(photos, "hero");
  const heroImgs = [coverImageUrl, ...heroGallery].filter(Boolean) as string[];

  return {
    heroImgs,
    photoAImgs: urlsFromSection(photos, "torn_a"),
    photoBImgs: urlsFromSection(photos, "torn_b"),
    avatarImgs: urlsFromSection(photos, "rsvp"),
  };
}

/**
 * Hero / torn_a / torn_b / rsvp avatars are global blocks on the invitation.
 * With multi-evento, las fotos pueden vivir solo en `eventContents`; fusiona por slot.
 */
export function resolveGlobalInvitationPhotoContent(
  globalContent: {
    cover_image_url?: string | null;
    gallery_photos?: InvitationPhoto[];
  },
  eventContents: Record<string, { cover_image_url?: string | null; gallery_photos?: InvitationPhoto[] }>,
  primaryEventId: string | null,
  invitedEventIds: string[]
): { cover_image_url: string | null; gallery_photos: InvitationPhoto[] } {
  const basePhotos = globalContent.gallery_photos ?? [];
  const baseCover = globalContent.cover_image_url ?? null;

  const mergeWithEvent = (eventId: string) => {
    const eventContent = eventContents[eventId];
    if (!eventContent) {
      return { cover_image_url: baseCover, gallery_photos: basePhotos };
    }
    return {
      cover_image_url: eventContent.cover_image_url || baseCover,
      gallery_photos: mergeEventPhotosBySection(basePhotos, eventContent.gallery_photos ?? []),
    };
  };

  const orderedIds = [
    ...(primaryEventId ? [primaryEventId] : []),
    ...invitedEventIds.filter((id) => id !== primaryEventId),
  ];

  for (const eventId of orderedIds) {
    const merged = mergeWithEvent(eventId);
    const sets = resolveMemoriesPhotoSets(merged.cover_image_url, merged.gallery_photos);
    if (
      sets.heroImgs.length > 0 ||
      sets.photoAImgs.length > 0 ||
      sets.photoBImgs.length > 0 ||
      sets.avatarImgs.length > 0
    ) {
      return merged;
    }
  }

  if (primaryEventId) return mergeWithEvent(primaryEventId);
  return { cover_image_url: baseCover, gallery_photos: basePhotos };
}
