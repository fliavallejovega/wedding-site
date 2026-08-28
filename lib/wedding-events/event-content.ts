/**
 * Per-event CMS overlay.
 *
 * Any key in PER_EVENT_CONTENT_KEYS can be overridden independently per event
 * (civil vs religious). An empty per-event value falls back to the global value,
 * so civil-only guests see civil content and religious-only guests see religious
 * content — even for narrative, hero, music, gift, and RSVP fields.
 *
 * Template B fields (reception_* / party_*) are intentionally excluded.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, InvitationPhoto } from "@/types/database";
import type { WeddingContentRow } from "@/lib/invitation/normalize-invitation-content";
import {
  mergeMemoriesSectionsJson,
  parseMemoriesSectionsJson,
  stringifyMemoriesSectionsJson,
} from "@/lib/invitation/memories-section-visibility";

/** Infer wedding_kind from event slug when CMS does not override it. */
export function weddingKindRowsForEventSlug(slug: string): WeddingContentRow[] {
  if (slug === "civil") return [{ key: "wedding_kind", value: "civil" }];
  if (slug === "religious") return [{ key: "wedding_kind", value: "religiosa" }];
  return [];
}

/** Site-settings keys that an event may override via wedding_event_content. */
export const PER_EVENT_SETTINGS_KEYS = new Set<string>([
  "couple_names",
  "wedding_date",
  "ceremony_time",
  "music_enabled",
]);

/** Keys that an event may override. Anything else stays global. */
export const PER_EVENT_CONTENT_KEYS = new Set<string>([
  ...PER_EVENT_SETTINGS_KEYS,
  // Hero / identity
  "headline",
  "cover_image_url",
  "wedding_kind",
  "rsvp_deadline",
  // Narrative / parents (civil may have different message or hide this section)
  "memories_love_message",
  "memories_parents_heading",
  "memories_bride_parents_label",
  "memories_groom_parents_label",
  "bride_parent_1",
  "bride_parent_2",
  "groom_parent_1",
  "groom_parent_2",
  // Ceremony / venue / logistics
  "venue_name",
  "venue_address",
  "venue_lat",
  "venue_lng",
  "ceremony_time",
  "date_label",
  "memories_calendar_intro",
  "memories_music_kicker",
  "memories_music_lede",
  "venue_notes",
  "venue_image_url",
  // Maps
  "maps_url_override",
  "waze_url_override",
  "apple_maps_url_override",
  "parking_info",
  "valet_info",
  "arrival_recommendations",
  "transportation_notes",
  "parking_info_enabled",
  "transportation_notes_enabled",
  "venue_exterior_enabled",
  // Itinerary
  "itinerary",
  // Dress code
  "dress_code",
  "dress_code_title",
  "dress_code_description",
  "dress_code_notes",
  "avoid_colors",
  "dress_code_palette_json",
  "dress_code_gallery_json",
  // Gift
  "gift_note",
  "gift_qr_url",
  // RSVP messages
  "memories_rsvp_success_confirmed",
  "memories_rsvp_success_declined",
  // Hub seating copy
  "memories_hub_seating_intro",
  "memories_hub_seating_pending",
  "memories_hub_seating_family_note",
  // Music (per-event tracks and settings)
  "audio_url",
  "main_audio_file_url",
  "main_audio_title",
  "main_audio_enabled",
  "reception_audio_url",
  "party_audio_file_url",
  "party_audio_title",
  "party_audio_enabled",
  "audio_fade_duration_ms",
  "audio_start_volume",
  "audio_party_volume",
  "audio_volume_prompt_enabled",
  "audio_volume_prompt_text",
  "party_audio_missing_behavior",
  // Guest experience
  "guest_experience_enabled",
  "guest_experience_hotels_json",
  "gx_schedule_json",
  "gx_contextual_notes_json",
  // Section visibility (order is global-only — see memories-section-order.ts)
  "memories_sections_json",
]);

type Client = SupabaseClient<Database>;

function mergeMemoriesSectionsRow(
  baseRows: WeddingContentRow[],
  eventValue: string
): WeddingContentRow[] {
  const baseRow = baseRows.find((r) => r.key === "memories_sections_json");
  const global = parseMemoriesSectionsJson(baseRow?.value);
  const event = parseMemoriesSectionsJson(eventValue);
  const merged = mergeMemoriesSectionsJson(global, event);
  const mergedValue = stringifyMemoriesSectionsJson(merged);
  const hasBase = baseRows.some((r) => r.key === "memories_sections_json");
  if (hasBase) {
    return baseRows.map((row) =>
      row.key === "memories_sections_json" ? { ...row, value: mergedValue } : row
    );
  }
  return [...baseRows, { key: "memories_sections_json", value: mergedValue }];
}

/** Raw per-event content rows for an event (empty array if none / schema missing). */
export async function getEventContentRows(
  supabase: Client,
  weddingEventId: string
): Promise<WeddingContentRow[]> {
  const { data } = await supabase
    .from("wedding_event_content")
    .select("key, value")
    .eq("wedding_event_id", weddingEventId);
  return (data ?? []) as WeddingContentRow[];
}

/** Per-event gallery photos, shaped like invitation_photos (empty if none). */
export async function getEventPhotos(
  supabase: Client,
  weddingEventId: string
): Promise<InvitationPhoto[]> {
  const { data } = await supabase
    .from("wedding_event_photos")
    .select("id, url, caption, display_order, memories_section")
    .eq("wedding_event_id", weddingEventId)
    .order("display_order");
  return (data ?? []) as InvitationPhoto[];
}

/**
 * Overlay per-event rows on top of base rows. Only PER_EVENT_CONTENT_KEYS are
 * eligible, and only non-empty per-event values override the global value.
 */
export function overlayEventContent(
  baseRows: WeddingContentRow[],
  eventRows: WeddingContentRow[]
): WeddingContentRow[] {
  const overrides = new Map<string, string>();
  for (const row of eventRows) {
    if (!PER_EVENT_CONTENT_KEYS.has(row.key)) continue;
    const v = (row.value ?? "").trim();
    if (v === "") continue;
    overrides.set(row.key, row.value ?? "");
  }
  if (overrides.size === 0) return baseRows;

  let result = baseRows;
  if (overrides.has("memories_sections_json")) {
    result = mergeMemoriesSectionsRow(result, overrides.get("memories_sections_json")!);
    overrides.delete("memories_sections_json");
  }

  result = result.map((row) =>
    overrides.has(row.key) ? { key: row.key, value: overrides.get(row.key)! } : row
  );
  // Append per-event keys that did not exist in the base rows.
  const baseKeys = new Set(result.map((r) => r.key));
  for (const [key, value] of overrides) {
    if (!baseKeys.has(key)) result.push({ key, value });
  }
  return result;
}

/**
 * When a per-event CMS row overrides couple_names / wedding_date / ceremony_time /
 * music_enabled, drop those keys from site_settings so normalizeInvitationContent
 * does not overwrite the explicit event overlay.
 *
 * Only `wedding_event_content` rows count — structured columns on `wedding_events`
 * (e.g. legacy event_time) must not block global Ajustes.
 */
export function filterGlobalSettingsForEvent(
  settings: WeddingContentRow[],
  eventCmsRows: WeddingContentRow[]
): WeddingContentRow[] {
  const overridden = new Set<string>();
  for (const row of eventCmsRows) {
    if (!PER_EVENT_SETTINGS_KEYS.has(row.key)) continue;
    if ((row.value ?? "").trim() === "") continue;
    overridden.add(row.key);
  }
  if (overridden.size === 0) return settings;
  return settings.filter((row) => !overridden.has(row.key));
}
