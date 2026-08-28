import {
  MEMORIES_SECTION_IDS,
  type MemoriesSectionId,
} from "@/lib/invitation/memories-section-visibility";

/** Sections that render on the guest invitation (not hub-only). */
export const INVITATION_MEMORIES_SECTION_IDS = new Set<MemoriesSectionId>([
  "hero",
  "countdown",
  "music",
  "date",
  "love_parents",
  "ceremony",
  "arrival",
  "party",
  "torn_a",
  "palette",
  "itinerary",
  "torn_b",
  "gift",
  "rsvp",
]);

/** CMS-only sections (hub / panel); reorder affects editor layout only. */
export const HUB_ONLY_MEMORIES_SECTION_IDS = new Set<MemoriesSectionId>([
  "menu",
  "hub_seating",
  "guest_experience",
]);

/**
 * Sections that render ONCE PER INVITED EVENT on the guest invitation (stacked
 * blocks labeled "Religiosa"/"Civil", see `wrapDualEventBlock` in
 * invitation-memories.tsx). Only include ids whose content is genuinely
 * event-scoped in the CMS (see `PER_EVENT_CONTENT_KEYS` in
 * lib/wedding-events/event-content.ts) — anything else must render once,
 * otherwise guests see identical duplicated blocks. This is a DIFFERENT
 * concern from `PER_EVENT_MEMORIES_SECTION_IDS` (visibility-override
 * eligibility only, no render duplication) — do not conflate the two.
 */
export const DUAL_EVENT_INVITATION_SECTION_IDS = new Set<MemoriesSectionId>([
  "countdown",
  "date",
  "ceremony",
  "arrival",
  "itinerary",
]);

/** Default render order on the guest invitation (aligned with CMS layout). */
export const DEFAULT_MEMORIES_INVITATION_SECTION_ORDER: MemoriesSectionId[] = [
  "hero",
  "music",
  "countdown",
  "date",
  "love_parents",
  "ceremony",
  "party",
  "arrival",
  "torn_a",
  "palette",
  "itinerary",
  "torn_b",
  "gift",
  "rsvp",
];

/** Default order in the CMS editor (hub sections at the end). */
export const DEFAULT_MEMORIES_CMS_SECTION_ORDER: MemoriesSectionId[] = [
  "hero",
  "countdown",
  "date",
  "love_parents",
  "ceremony",
  "party",
  "arrival",
  "torn_a",
  "palette",
  "itinerary",
  "torn_b",
  "gift",
  "rsvp",
  "menu",
  "hub_seating",
  "music",
  "guest_experience",
];

const SECTION_ID_SET = new Set<MemoriesSectionId>(MEMORIES_SECTION_IDS);

export function parseMemoriesSectionOrderJson(raw?: string | null): MemoriesSectionId[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: MemoriesSectionId[] = [];
    for (const item of parsed) {
      if (typeof item !== "string" || !SECTION_ID_SET.has(item as MemoriesSectionId)) continue;
      const id = item as MemoriesSectionId;
      if (!out.includes(id)) out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * "party" no es reordenable desde el editor (no aparece en la lista de drag &
 * drop, ver `isSectionInEditor` en memories-content-editor.tsx), así que su
 * posición no depende de lo guardado: siempre se fija justo después de
 * "ceremony", sea cual sea el orden almacenado u orden CMS histórico.
 */
function pinPartyAfterCeremony(order: MemoriesSectionId[]): MemoriesSectionId[] {
  if (!order.includes("party")) return order;
  const withoutParty = order.filter((id) => id !== "party");
  const ceremonyIndex = withoutParty.indexOf("ceremony");
  if (ceremonyIndex === -1) return order;
  return [
    ...withoutParty.slice(0, ceremonyIndex + 1),
    "party",
    ...withoutParty.slice(ceremonyIndex + 1),
  ];
}

/**
 * "gift" siempre va después de torn_b (o justo antes de rsvp si no hay torn_b),
 * igual que el layout legacy — evita que un orden CMS antiguo lo deje tras padres.
 */
function pinGiftBeforeRsvp(order: MemoriesSectionId[]): MemoriesSectionId[] {
  if (!order.includes("gift")) return order;
  const withoutGift = order.filter((id) => id !== "gift");
  const tornBIndex = withoutGift.indexOf("torn_b");
  const rsvpIndex = withoutGift.indexOf("rsvp");
  const insertAt =
    tornBIndex >= 0
      ? tornBIndex + 1
      : rsvpIndex >= 0
        ? rsvpIndex
        : withoutGift.length;
  return [...withoutGift.slice(0, insertAt), "gift", ...withoutGift.slice(insertAt)];
}

/** Per-event content on the invitation (rendered once per invited event). */
export function isPerEventInvitationSectionId(id: MemoriesSectionId): boolean {
  return DUAL_EVENT_INVITATION_SECTION_IDS.has(id);
}

/** Append missing section ids using `fallback` order; drop unknown ids. */
export function normalizeMemoriesSectionOrder(
  order: MemoriesSectionId[],
  fallback: MemoriesSectionId[] = DEFAULT_MEMORIES_CMS_SECTION_ORDER,
  options?: { applyLegacyPins?: boolean }
): MemoriesSectionId[] {
  const out: MemoriesSectionId[] = [];
  const seen = new Set<MemoriesSectionId>();
  for (const id of order) {
    if (!SECTION_ID_SET.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of fallback) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of MEMORIES_SECTION_IDS) {
    if (seen.has(id)) continue;
    out.push(id);
  }
  if (options?.applyLegacyPins === false) return out;
  return pinGiftBeforeRsvp(pinPartyAfterCeremony(out));
}

function resolveStoredSectionOrder(mergedStringMap: Record<string, string>): MemoriesSectionId[] {
  // Section order is global-only so civil/religious CMS pages stay in sync.
  return parseMemoriesSectionOrderJson(mergedStringMap.memories_section_order_json);
}

export function resolveMemoriesSectionOrder(
  mergedStringMap: Record<string, string>,
  _eventOverlayMap?: Record<string, string>
): MemoriesSectionId[] {
  const stored = resolveStoredSectionOrder(mergedStringMap);
  if (stored.length === 0) {
    return pinGiftBeforeRsvp(pinPartyAfterCeremony([...DEFAULT_MEMORIES_CMS_SECTION_ORDER]));
  }
  return normalizeMemoriesSectionOrder(stored, DEFAULT_MEMORIES_CMS_SECTION_ORDER, {
    applyLegacyPins: false,
  });
}

/** Invitation render order (hub-only sections excluded). */
export function resolveInvitationSectionOrder(
  mergedStringMap: Record<string, string>,
  _eventOverlayMap?: Record<string, string>
): MemoriesSectionId[] {
  const stored = resolveStoredSectionOrder(mergedStringMap);
  if (stored.length === 0) {
    return pinGiftBeforeRsvp(pinPartyAfterCeremony([...DEFAULT_MEMORIES_INVITATION_SECTION_ORDER]));
  }
  const invitationOrder = stored.filter((id) => INVITATION_MEMORIES_SECTION_IDS.has(id));
  return normalizeMemoriesSectionOrder(
    invitationOrder,
    DEFAULT_MEMORIES_INVITATION_SECTION_ORDER,
    { applyLegacyPins: false }
  );
}

export function stringifyMemoriesSectionOrderJson(order: MemoriesSectionId[]): string {
  return JSON.stringify(order);
}
