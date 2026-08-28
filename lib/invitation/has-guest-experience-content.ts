import type { InvitationContent } from "@/lib/invitation/normalize-invitation-content";

function hasTrim(s: string | undefined) {
  return !!(s && s.trim());
}

/** Pure predicate: server- and client-safe. Used by InvitationBodyA and GuestExperienceRoot. */
export function hasGuestExperienceContent(c: InvitationContent): boolean {
  if (!c.guest_experience_enabled) return false;

  const map =
    hasTrim(c.venue_notes) ||
    hasTrim(c.venue_image_url) ||
    hasTrim(c.maps_url_override) ||
    hasTrim(c.waze_url_override) ||
    hasTrim(c.apple_maps_url_override);

  const arrival =
    hasTrim(c.parking_info) ||
    hasTrim(c.valet_info) ||
    hasTrim(c.arrival_recommendations) ||
    hasTrim(c.transportation_notes);

  const dress =
    hasTrim(c.dress_code_title) ||
    hasTrim(c.dress_code_description) ||
    hasTrim(c.dress_code_notes) ||
    hasTrim(c.avoid_colors) ||
    c.dress_code_palette.length > 0 ||
    c.dress_code_gallery_urls.some((u) => hasTrim(u));

  const hotels = c.gx_hotels.some(
    (h) =>
      hasTrim(h.name) ||
      hasTrim(h.image_url) ||
      hasTrim(h.short_description) ||
      hasTrim(h.booking_url)
  );

  const schedule = c.gx_schedule.some(
    (s) =>
      hasTrim(s.title) ||
      hasTrim(s.time) ||
      hasTrim(s.description) ||
      hasTrim(s.location)
  );

  const ctx = c.gx_contextual_notes.some((n) => hasTrim(n.title) || hasTrim(n.body));

  return !!(map || arrival || dress || hotels || schedule || ctx);
}
