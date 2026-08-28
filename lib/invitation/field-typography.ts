import type { InvitationFontRole } from "@/lib/fonts/invitation-font-registry";
import type { InvitationFieldDef } from "@/modules/invitations/content-schema";

/** Default font role per CMS field key (invitation text fields only). */
export const INVITATION_FIELD_FONT_ROLES: Record<string, InvitationFontRole> = {
  headline: "display",
  subheadline: "sans",
  body: "serif",
  body_quote: "serif",
  memories_love_message: "serif",
  memories_parents_heading: "display",
  memories_bride_parents_label: "sans",
  memories_groom_parents_label: "sans",
  memories_rsvp_success_confirmed: "sans",
  memories_rsvp_success_declined: "sans",
  memories_hub_seating_intro: "sans",
  memories_hub_seating_family_note: "sans",
  memories_hub_seating_pending: "sans",
  bride_parent_1: "display",
  bride_parent_2: "display",
  groom_parent_1: "display",
  groom_parent_2: "display",
  date_label: "sans",
  memories_calendar_intro: "display",
  memories_music_kicker: "sans",
  memories_music_lede: "display",
  ceremony_time: "sans",
  venue_name: "display",
  venue_address: "sans",
  venue_notes: "serif",
  reception_venue: "display",
  reception_address: "sans",
  reception_time: "sans",
  dress_code: "display",
  dress_code_title: "display",
  dress_code_description: "serif",
  dress_code_notes: "serif",
  avoid_colors: "sans",
  closing_message: "serif",
  itinerary: "sans",
  gift_note: "serif",
  notes: "serif",
  secret_message: "serif",
  parking_info: "sans",
  valet_info: "sans",
  arrival_recommendations: "sans",
  transportation_notes: "sans",
  main_audio_title: "sans",
  party_audio_title: "sans",
  audio_volume_prompt_text: "sans",
  party_wall_exclusive_label: "sans",
  party_wall_title_line1: "display",
  party_wall_title_line2: "display",
  party_hero_pill: "sans",
  party_hero_title_line1: "display",
  party_hero_title_line2: "display",
  party_hero_subtext: "serif",
  party_scroll_hint: "sans",
  party_location_kicker: "sans",
  party_rsvp_section_label: "sans",
  party_rsvp_title: "display",
  party_rsvp_subtitle: "serif",
  party_rsvp_confirm_button: "sans",
  party_rsvp_decline_button: "sans",
  party_rsvp_submit: "sans",
  party_rsvp_submit_updating: "sans",
  party_rsvp_personas_label: "sans",
  party_rsvp_success_confirmed: "sans",
  party_rsvp_success_declined: "sans",
  party_rsvp_change_response: "sans",
  party_rsvp_sending: "sans",
  party_close_body: "serif",
  party_close_footer: "sans",
};

export function getFieldFontRole(field: InvitationFieldDef): InvitationFontRole | null {
  if (field.fontRole) return field.fontRole;
  if (field.type !== "text" && field.type !== "textarea") return null;
  return INVITATION_FIELD_FONT_ROLES[field.key] ?? "sans";
}

export function isTextLikeInvitationField(field: InvitationFieldDef): boolean {
  return field.type === "text" || field.type === "textarea";
}
