import { buildMonthGrid } from "@/lib/invitation/build-month-grid";
import { hasGuestExperienceContent } from "@/lib/invitation/has-guest-experience-content";
import { hasArrivalInvitationContent } from "@/lib/invitation/arrival-content";
import { hasMemoriesParentsContent, resolveMemoriesLoveNarrative } from "@/lib/invitation/memories-parents";
import { resolveMemoriesPhotoSets } from "@/lib/invitation/memories-photos";
import type { InvitationContent } from "@/lib/invitation/normalize-invitation-content";
import type { InvitationPhoto } from "@/types/database";

export const MEMORIES_SECTION_IDS = [
  "hero",
  "countdown",
  "date",
  "love_parents",
  "ceremony",
  "arrival",
  "torn_a",
  "palette",
  "itinerary",
  "torn_b",
  "gift",
  "rsvp",
  "party",
  "menu",
  "hub_seating",
  "music",
  "guest_experience",
] as const;

export type MemoriesSectionId = (typeof MEMORIES_SECTION_IDS)[number];

/**
 * Sections whose VISIBILITY toggle may be overridden per wedding event
 * (Civil / Religiosa) in the CMS. This only controls whether the section
 * shows/hides for a given event — it does NOT mean the section renders
 * twice on the guest invitation. Render duplication is a separate concern,
 * see `DUAL_EVENT_INVITATION_SECTION_IDS` in memories-section-order.ts.
 */
export const PER_EVENT_MEMORIES_SECTION_IDS = new Set<MemoriesSectionId>([
  "countdown",
  "date",
  "ceremony",
  "arrival",
  "itinerary",
  "music",
  "menu",
  "hub_seating",
  "guest_experience",
]);

export type MemoriesSectionVisibilityContext = {
  content: InvitationContent;
  heroImgs: string[];
  photoAImgs: string[];
  photoBImgs: string[];
  invitationSlug?: string | null;
};

export function buildMemoriesSectionVisibilityContext(
  content: InvitationContent,
  invitationSlug?: string | null
): MemoriesSectionVisibilityContext {
  const { heroImgs, photoAImgs, photoBImgs } = resolveMemoriesPhotoSets(
    content.cover_image_url,
    content.gallery_photos ?? []
  );
  return { content, heroImgs, photoAImgs, photoBImgs, invitationSlug };
}

/**
 * Secciones cuya visibilidad es SIEMPRE inferida (nunca un override guardado).
 * "party" depende de `invitationSlug === "invitation_type_b"` + datos de recepción,
 * algo que el editor de contenido Memories (ámbito type_a, sin slug) no puede
 * evaluar: al guardar persistía `party: false` sin querer y ocultaba la Fiesta
 * para todos. Ignoramos cualquier valor almacenado y dejamos que
 * `inferMemoriesSectionVisible` decida. Auto-sana datos ya guardados sin migración.
 */
const INFERRED_ONLY_MEMORIES_SECTION_IDS = new Set<MemoriesSectionId>(["party"]);

export function parseMemoriesSectionsJson(
  raw?: string | null
): Partial<Record<MemoriesSectionId, boolean>> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Partial<Record<MemoriesSectionId, boolean>> = {};
    for (const id of MEMORIES_SECTION_IDS) {
      if (INFERRED_ONLY_MEMORIES_SECTION_IDS.has(id)) continue;
      const v = (parsed as Record<string, unknown>)[id];
      if (typeof v === "boolean") out[id] = v;
    }
    return out;
  } catch {
    return {};
  }
}

/** Merge global + per-event section visibility (all 17 keys). */
export function mergeMemoriesSectionsJson(
  global: Partial<Record<MemoriesSectionId, boolean>>,
  event: Partial<Record<MemoriesSectionId, boolean>>
): Partial<Record<MemoriesSectionId, boolean>> {
  const merged = { ...global };
  for (const id of MEMORIES_SECTION_IDS) {
    if (id in event) merged[id] = event[id];
  }
  return merged;
}

export function resolveMemoriesSectionsOverrides(
  mergedStringMap: Record<string, string>,
  eventOverlayMap?: Record<string, string>
): Partial<Record<MemoriesSectionId, boolean>> {
  const global = parseMemoriesSectionsJson(mergedStringMap.memories_sections_json);
  if (!eventOverlayMap) return global;
  const event = parseMemoriesSectionsJson(eventOverlayMap.memories_sections_json);
  return mergeMemoriesSectionsJson(global, event);
}

function inferArrivalVisible(content: InvitationContent): boolean {
  return hasArrivalInvitationContent(content);
}

export function hasItineraryContent(content: InvitationContent): boolean {
  const schedule = (content.gx_schedule ?? []).some(
    (s) => s.time?.trim() || s.title?.trim()
  );
  return schedule || Boolean(content.itinerary?.trim());
}

/** Whether the section would render today without an explicit CMS override. */
export function inferMemoriesSectionVisible(
  id: MemoriesSectionId,
  ctx: MemoriesSectionVisibilityContext
): boolean {
  const { content, heroImgs, photoAImgs, photoBImgs, invitationSlug } = ctx;

  switch (id) {
    case "hero":
      return true;
    case "countdown":
      return true;
    case "date":
      return buildMonthGrid(content.wedding_date) != null;
    case "love_parents":
      if (content.wedding_kind === "civil") {
        return (
          hasMemoriesParentsContent(content) || Boolean(resolveMemoriesLoveNarrative(content))
        );
      }
      return true;
    case "ceremony":
      return Boolean(
        content.ceremony_time?.trim() ||
          content.venue_name?.trim() ||
          content.venue_address?.trim() ||
          content.venue_lat?.trim() ||
          content.venue_lng?.trim() ||
          content.maps_url_override?.trim()
      );
    case "arrival":
      return inferArrivalVisible(content);
    case "torn_a":
      return photoAImgs.length > 0;
    case "palette":
      return content.wedding_kind !== "civil";
    case "itinerary":
      return hasItineraryContent(content);
    case "torn_b":
      return photoBImgs.length > 0;
    case "gift":
      return true;
    case "rsvp":
      return true;
    case "party":
      return (
        invitationSlug === "invitation_type_b" &&
        Boolean(
          content.reception_time?.trim() ||
            content.reception_venue?.trim() ||
            content.reception_address?.trim()
        )
      );
    case "menu":
      return true;
    case "hub_seating":
      return true;
    case "music":
      return content.music_enabled && Boolean(content.audio_url?.trim());
    case "guest_experience":
      return hasGuestExperienceContent(content);
    default:
      return true;
  }
}

export function isMemoriesSectionVisible(
  id: MemoriesSectionId,
  ctx: MemoriesSectionVisibilityContext,
  overrides?: Partial<Record<MemoriesSectionId, boolean>>
): boolean {
  if (overrides?.[id] === false) return false;
  const inferred = inferMemoriesSectionVisible(id, ctx);
  if (overrides?.[id] === true) return true;
  return inferred;
}

/** Resolved visibility for one invitation content scope (guest-facing). */
export function buildMemoriesSectionVisibilityState(
  content: InvitationContent,
  invitationSlug?: string | null,
  fallbackOverrides?: Partial<Record<MemoriesSectionId, boolean>>
): Record<MemoriesSectionId, boolean> {
  const ctx = buildMemoriesSectionVisibilityContext(content, invitationSlug);
  const overrides = content.memories_sections ?? fallbackOverrides;
  const state = {} as Record<MemoriesSectionId, boolean>;
  for (const id of MEMORIES_SECTION_IDS) {
    state[id] = isMemoriesSectionVisible(id, ctx, overrides);
  }
  return state;
}

export function resolveMemoriesSectionVisibilityState(
  mergedStringMap: Record<string, string>,
  ctx: MemoriesSectionVisibilityContext,
  eventOverlayMap?: Record<string, string>
): Record<MemoriesSectionId, boolean> {
  const overrides = resolveMemoriesSectionsOverrides(mergedStringMap, eventOverlayMap);
  const state = {} as Record<MemoriesSectionId, boolean>;
  for (const id of MEMORIES_SECTION_IDS) {
    state[id] = isMemoriesSectionVisible(id, ctx, overrides);
  }
  return state;
}

/** CMS editor toggles: respect stored overrides; infer only when no override exists. */
export function resolveEditorSectionToggleState(
  mergedStringMap: Record<string, string>,
  ctx: MemoriesSectionVisibilityContext,
  eventOverlayMap?: Record<string, string>
): Record<MemoriesSectionId, boolean> {
  const overrides = resolveMemoriesSectionsOverrides(mergedStringMap, eventOverlayMap);
  const state = {} as Record<MemoriesSectionId, boolean>;
  for (const id of MEMORIES_SECTION_IDS) {
    state[id] = id in overrides ? overrides[id]! : inferMemoriesSectionVisible(id, ctx);
  }
  return state;
}

export function splitMemoriesSectionVisibilityForSave(
  state: Record<MemoriesSectionId, boolean>
): {
  global: Partial<Record<MemoriesSectionId, boolean>>;
  perEvent: Partial<Record<MemoriesSectionId, boolean>>;
} {
  const global: Partial<Record<MemoriesSectionId, boolean>> = {};
  const perEvent: Partial<Record<MemoriesSectionId, boolean>> = {};
  for (const id of MEMORIES_SECTION_IDS) {
    if (PER_EVENT_MEMORIES_SECTION_IDS.has(id)) {
      perEvent[id] = state[id];
    } else {
      global[id] = state[id];
    }
  }
  return { global, perEvent };
}

export function stringifyMemoriesSectionsJson(
  sections: Partial<Record<MemoriesSectionId, boolean>>
): string {
  const payload: Record<string, boolean> = {};
  for (const id of MEMORIES_SECTION_IDS) {
    if (typeof sections[id] === "boolean") payload[id] = sections[id]!;
  }
  return JSON.stringify(payload);
}

export function isMemoriesMenuEnabled(
  content: InvitationContent,
  invitationSlug?: string | null
): boolean {
  const ctx = buildMemoriesSectionVisibilityContext(content, invitationSlug);
  return isMemoriesSectionVisible("menu", ctx, content.memories_sections);
}

export function buildMemoriesSectionVisibilityContextFromPhotos(
  content: InvitationContent,
  photos: InvitationPhoto[],
  invitationSlug?: string | null
): MemoriesSectionVisibilityContext {
  const gallery = photos.length ? photos : (content.gallery_photos ?? []);
  const withGallery = { ...content, gallery_photos: gallery };
  return buildMemoriesSectionVisibilityContext(withGallery, invitationSlug);
}
