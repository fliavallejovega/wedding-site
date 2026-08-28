/**
 * Single source of truth: wedding_content rows (+ site_settings rows + photos)
 * → merged string map → {@link InvitationContent} for preview, invite, and CMS.
 */

import type { InvitationPhoto } from "@/types/database";
import {
  parseDressCodeGalleryJson,
  parseDressCodePaletteJson,
  parseGxContextualNotesJson,
  parseGxHotelsJson,
  parseGxScheduleJson,
  type GxContextualNote,
  type GxDressPaletteSwatch,
  type GxHotelItem,
  type GxScheduleItem,
} from "@/lib/invitation/guest-experience-schema";
import {
  PARTY_COPY_DEFAULTS,
  getInvitationFieldValue,
} from "@/modules/invitations/content-schema";
import {
  HUB_SEATING_FAMILY_NOTE_DEFAULT,
  HUB_SEATING_INTRO_DEFAULT,
  HUB_SEATING_PENDING_DEFAULT,
} from "@/lib/guest-hub/hub-seating-message";
import {
  parseMemoriesSectionsJson,
  type MemoriesSectionId,
} from "@/lib/invitation/memories-section-visibility";
import { resolveMemoriesSectionOrder, resolveInvitationSectionOrder } from "@/lib/invitation/memories-section-order";

export type PartyAudioMissingBehavior = "keep_main" | "fade_main";

export type {
  GxContextualNote,
  GxDressPaletteSwatch,
  GxHotelItem,
  GxScheduleItem,
} from "@/lib/invitation/guest-experience-schema";

export interface InvitationContent {
  headline: string;
  subheadline: string;
  body: string;
  body_quote: string;
  memories_love_message: string;
  memories_parents_heading: string;
  memories_bride_parents_label: string;
  memories_groom_parents_label: string;
  memories_rsvp_success_confirmed: string;
  memories_rsvp_success_declined: string;
  memories_hub_seating_intro: string;
  memories_hub_seating_family_note: string;
  memories_hub_seating_pending: string;
  bride_parent_1: string;
  bride_parent_2: string;
  groom_parent_1: string;
  groom_parent_2: string;
  date_label: string;
  memories_calendar_intro: string;
  memories_music_kicker: string;
  memories_music_lede: string;
  ceremony_time: string;
  venue_name: string;
  venue_address: string;
  venue_lat: string;
  venue_lng: string;
  reception_venue: string;
  reception_address: string;
  reception_lat: string;
  reception_lng: string;
  reception_time: string;
  dress_code: string;
  rsvp_url: string;
  closing_message: string;
  cover_image_url: string;
  /** Resolved main track URL (legacy `audio_url` || canonical `main_audio_file_url`). */
  audio_url: string;
  couple_names: string;
  wedding_date: string;
  music_enabled: boolean;
  gallery_photos: InvitationPhoto[];
  itinerary: string;
  gift_qr_url: string;
  gift_note: string;
  notes: string;
  secret_message: string;
  /** Resolved party track URL (legacy `reception_audio_url` || canonical `party_audio_file_url`). */
  reception_audio_url: string;
  party_enabled: boolean;
  main_audio_title: string;
  main_audio_enabled: boolean;
  party_audio_title: string;
  party_audio_enabled: boolean;
  audio_fade_duration_ms: number;
  audio_start_volume: number;
  audio_party_volume: number;
  audio_volume_prompt_enabled: boolean;
  audio_volume_prompt_text: string;
  party_audio_missing_behavior: PartyAudioMissingBehavior;
  party_wall_exclusive_label: string;
  party_wall_title_line1: string;
  party_wall_title_line2: string;
  party_hero_pill: string;
  party_hero_title_line1: string;
  party_hero_title_line2: string;
  party_hero_subtext: string;
  party_scroll_hint: string;
  party_location_kicker: string;
  party_rsvp_section_label: string;
  party_rsvp_title: string;
  party_rsvp_subtitle: string;
  party_rsvp_confirm_button: string;
  party_rsvp_decline_button: string;
  party_rsvp_submit: string;
  party_rsvp_submit_updating: string;
  party_rsvp_personas_label: string;
  party_rsvp_success_confirmed: string;
  party_rsvp_success_declined: string;
  party_rsvp_change_response: string;
  party_rsvp_sending: string;
  party_close_body: string;
  party_close_footer: string;

  /** Guest Experience (Type A / merged Part 1) — optional premium blocks */
  guest_experience_enabled: boolean;
  parking_info_enabled: boolean;
  transportation_notes_enabled: boolean;
  venue_exterior_enabled: boolean;
  venue_notes: string;
  venue_image_url: string;
  maps_url_override: string;
  waze_url_override: string;
  apple_maps_url_override: string;
  parking_info: string;
  valet_info: string;
  arrival_recommendations: string;
  transportation_notes: string;
  dress_code_title: string;
  dress_code_description: string;
  dress_code_notes: string;
  avoid_colors: string;
  dress_code_palette: GxDressPaletteSwatch[];
  dress_code_gallery_urls: string[];
  /** Tipo de boda de esta invitación: "religiosa" | "civil" | "" (sin definir).
   *  La paleta de colores de vestimenta solo se muestra si NO es "civil". */
  wedding_kind: string;
  /** Fecha límite para confirmar asistencia (texto libre, p.ej. "1 de julio de 2026"). */
  rsvp_deadline: string;
  gx_hotels: GxHotelItem[];
  gx_schedule: GxScheduleItem[];
  gx_contextual_notes: GxContextualNote[];
  /** Explicit CMS overrides for Memories section visibility (`false` = ocultar). */
  memories_sections: Partial<Record<MemoriesSectionId, boolean>>;
  /** CMS / invitation section order (full list; hub-only ids affect editor only). */
  memories_section_order: MemoriesSectionId[];
  /** Resolved order for guest invitation render (hub-only sections excluded). */
  memories_invitation_section_order: MemoriesSectionId[];
}

export type WeddingContentRow = { key: string; value: string | null };

export interface NormalizeInvitationResult {
  content: InvitationContent;
  /** Rows + settings merged as strings (before coercion). CMS uses this for raw defaults (tri-state booleans, etc.). */
  mergedStringMap: Record<string, string>;
}

function parseVolume(s: string, fallback: number): number {
  const n = parseFloat(s);
  if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
  return fallback;
}

function parseFadeMs(s: string, fallback: number): number {
  const n = parseInt(s, 10);
  if (Number.isFinite(n) && n >= 300 && n <= 8000) return n;
  return fallback;
}

function partyCopy(map: Record<string, string>, key: keyof typeof PARTY_COPY_DEFAULTS): string {
  return getInvitationFieldValue(map, key, PARTY_COPY_DEFAULTS[key]);
}

/**
 * Pure normalization: same inputs as the former `extractContent` (rows + settings + photos).
 * Alias resolution for audio happens here only.
 */
export function normalizeInvitationContent(
  rows: WeddingContentRow[],
  settings: WeddingContentRow[],
  photos: InvitationPhoto[] = []
): NormalizeInvitationResult {
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value ?? "";
  for (const row of settings) map[row.key] = row.value ?? "";

  const mergedStringMap: Record<string, string> = { ...map };

  const mainAudioFlag = map["main_audio_enabled"] ?? "";
  const main_audio_enabled =
    mainAudioFlag === "false"
      ? false
      : mainAudioFlag === "true"
        ? true
        : map["music_enabled"] !== "false";

  const partyAudioFlag = map["party_audio_enabled"] ?? "";
  const party_audio_enabled = partyAudioFlag !== "false";

  const party_enabled = map["party_enabled"] !== "false";

  const missingRaw = map["party_audio_missing_behavior"] ?? "";
  const party_audio_missing_behavior: PartyAudioMissingBehavior =
    missingRaw === "fade_main" ? "fade_main" : "keep_main";

  const content: InvitationContent = {
    headline: map["headline"] ?? "",
    subheadline: map["subheadline"] ?? "",
    body: map["body"] ?? "",
    body_quote: map["body_quote"] ?? "",
    memories_love_message:
      map["memories_love_message"] ??
      "Desde que nuestros caminos se cruzaron, supimos que la vida tenía preparado algo especial para nosotros. Hoy queremos compartir contigo ese sueño hecho realidad: nuestra boda religiosa, símbolo del amor, la confianza y la felicidad que hemos construido juntos.",
    memories_parents_heading: map["memories_parents_heading"] ?? "Nuestros padres",
    memories_bride_parents_label: map["memories_bride_parents_label"] ?? "De la novia",
    memories_groom_parents_label: map["memories_groom_parents_label"] ?? "Del novio",
    memories_rsvp_success_confirmed:
      map["memories_rsvp_success_confirmed"] ??
      "¡Gracias por confirmar! En un momento te llevaremos a tu aplicación, donde podrás ver tu mesa y los detalles de la boda.",
    memories_rsvp_success_declined:
      map["memories_rsvp_success_declined"] ?? "Gracias por avisarnos. Hemos registrado tu respuesta.",
    memories_hub_seating_intro:
      map["memories_hub_seating_intro"] ?? HUB_SEATING_INTRO_DEFAULT,
    memories_hub_seating_family_note:
      map["memories_hub_seating_family_note"] ?? HUB_SEATING_FAMILY_NOTE_DEFAULT,
    memories_hub_seating_pending:
      map["memories_hub_seating_pending"] ?? HUB_SEATING_PENDING_DEFAULT,
    bride_parent_1: map["bride_parent_1"] ?? "Berlizabeth Ramos",
    bride_parent_2: map["bride_parent_2"] ?? "Jaime Vega",
    groom_parent_1: map["groom_parent_1"] ?? "Javier Vallejo",
    groom_parent_2: map["groom_parent_2"] ?? "Piedad Mendoza",
    date_label: map["date_label"] ?? "",
    memories_calendar_intro:
      map["memories_calendar_intro"] ?? "Te esperamos para celebrar nuestra boda",
    memories_music_kicker:
      map["memories_music_kicker"]?.trim() || "Con todo nuestro cariño",
    memories_music_lede:
      map["memories_music_lede"]?.trim() ||
      "Les invitamos a ser parte de este capítulo tan especial de nuestra historia.",
    ceremony_time: map["ceremony_time"] ?? "",
    venue_name: map["venue_name"] ?? "",
    venue_address: map["venue_address"] ?? "",
    venue_lat: map["venue_lat"] ?? "",
    venue_lng: map["venue_lng"] ?? "",
    reception_venue: map["reception_venue"] ?? "",
    reception_address: map["reception_address"] ?? "",
    reception_lat: map["reception_lat"] ?? "",
    reception_lng: map["reception_lng"] ?? "",
    reception_time: map["reception_time"] ?? "",
    dress_code: map["dress_code"] ?? "",
    rsvp_url: map["rsvp_url"] ?? "",
    closing_message: map["closing_message"] ?? "",
    cover_image_url: map["cover_image_url"] ?? "",
    audio_url: map["audio_url"] || map["main_audio_file_url"] || "",
    couple_names: map["couple_names"] ?? "",
    wedding_date: map["wedding_date"] ?? "",
    music_enabled: map["music_enabled"] !== "false",
    gallery_photos: photos,
    itinerary: map["itinerary"] ?? "",
    gift_qr_url: map["gift_qr_url"] ?? "",
    gift_note: map["gift_note"] ?? "",
    notes: map["notes"] ?? "",
    secret_message: map["secret_message"] ?? "",
    reception_audio_url: map["reception_audio_url"] || map["party_audio_file_url"] || "",
    party_enabled,
    main_audio_title: map["main_audio_title"] ?? "",
    main_audio_enabled,
    party_audio_title: map["party_audio_title"] ?? "",
    party_audio_enabled,
    audio_fade_duration_ms: parseFadeMs(map["audio_fade_duration_ms"] ?? "", 1800),
    audio_start_volume: parseVolume(map["audio_start_volume"] ?? "", 0.85),
    audio_party_volume: parseVolume(map["audio_party_volume"] ?? "", 0.9),
    audio_volume_prompt_enabled: map["audio_volume_prompt_enabled"] !== "false",
    audio_volume_prompt_text: getInvitationFieldValue(
      map,
      "audio_volume_prompt_text",
      "Sube el volumen para una mejor experiencia"
    ),
    party_audio_missing_behavior,
    party_wall_exclusive_label: partyCopy(map, "party_wall_exclusive_label"),
    party_wall_title_line1: partyCopy(map, "party_wall_title_line1"),
    party_wall_title_line2: partyCopy(map, "party_wall_title_line2"),
    party_hero_pill: partyCopy(map, "party_hero_pill"),
    party_hero_title_line1: partyCopy(map, "party_hero_title_line1"),
    party_hero_title_line2: partyCopy(map, "party_hero_title_line2"),
    party_hero_subtext: partyCopy(map, "party_hero_subtext"),
    party_scroll_hint: partyCopy(map, "party_scroll_hint"),
    party_location_kicker: partyCopy(map, "party_location_kicker"),
    party_rsvp_section_label: partyCopy(map, "party_rsvp_section_label"),
    party_rsvp_title: partyCopy(map, "party_rsvp_title"),
    party_rsvp_subtitle: partyCopy(map, "party_rsvp_subtitle"),
    party_rsvp_confirm_button: partyCopy(map, "party_rsvp_confirm_button"),
    party_rsvp_decline_button: partyCopy(map, "party_rsvp_decline_button"),
    party_rsvp_submit: partyCopy(map, "party_rsvp_submit"),
    party_rsvp_submit_updating: partyCopy(map, "party_rsvp_submit_updating"),
    party_rsvp_personas_label: partyCopy(map, "party_rsvp_personas_label"),
    party_rsvp_success_confirmed: partyCopy(map, "party_rsvp_success_confirmed"),
    party_rsvp_success_declined: partyCopy(map, "party_rsvp_success_declined"),
    party_rsvp_change_response: partyCopy(map, "party_rsvp_change_response"),
    party_rsvp_sending: partyCopy(map, "party_rsvp_sending"),
    party_close_body: partyCopy(map, "party_close_body"),
    party_close_footer: partyCopy(map, "party_close_footer"),

    guest_experience_enabled: map["guest_experience_enabled"] !== "false",
    parking_info_enabled: map["parking_info_enabled"] !== "false",
    transportation_notes_enabled: map["transportation_notes_enabled"] !== "false",
    venue_exterior_enabled: map["venue_exterior_enabled"] !== "false",
    venue_notes: map["venue_notes"] ?? "",
    venue_image_url: map["venue_image_url"] ?? "",
    maps_url_override: map["maps_url_override"] ?? "",
    waze_url_override: map["waze_url_override"] ?? "",
    apple_maps_url_override: map["apple_maps_url_override"] ?? "",
    parking_info: map["parking_info"] ?? "",
    valet_info: map["valet_info"] ?? "",
    arrival_recommendations: map["arrival_recommendations"] ?? "",
    transportation_notes: map["transportation_notes"] ?? "",
    dress_code_title: map["dress_code_title"] ?? "",
    dress_code_description: map["dress_code_description"] ?? "",
    dress_code_notes: map["dress_code_notes"] ?? "",
    avoid_colors: map["avoid_colors"] ?? "",
    dress_code_palette: parseDressCodePaletteJson(map["dress_code_palette_json"] ?? ""),
    dress_code_gallery_urls: parseDressCodeGalleryJson(map["dress_code_gallery_json"] ?? ""),
    wedding_kind: map["wedding_kind"] ?? "",
    rsvp_deadline: map["rsvp_deadline"] ?? "",
    gx_hotels: parseGxHotelsJson(map["guest_experience_hotels_json"] ?? ""),
    gx_schedule: parseGxScheduleJson(map["gx_schedule_json"] ?? ""),
    gx_contextual_notes: parseGxContextualNotesJson(map["gx_contextual_notes_json"] ?? ""),
    memories_sections: parseMemoriesSectionsJson(map["memories_sections_json"]),
    memories_section_order: resolveMemoriesSectionOrder(map),
    memories_invitation_section_order: resolveInvitationSectionOrder(map),
  };

  return { content, mergedStringMap };
}
