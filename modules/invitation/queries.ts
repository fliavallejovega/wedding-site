import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { loadGuestRowForAuthUser } from "@/lib/auth/guest-for-user";
import { resolveTheme, type ResolvedTheme, type TemplateSlug } from "@/lib/theme/resolve";
import type { GuestRsvpState, InvitationPhoto } from "@/types/database";
import { mergePart1AndTypeBOverlay } from "@/lib/invitation/merge-wedding-content";
import { withProxiedR2Audio } from "@/lib/invitation/proxy-r2-audio";
import { mergeEventPhotosBySection } from "@/lib/invitation/memories-photos";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import {
  getEventContentRows,
  getEventPhotos,
  overlayEventContent,
  filterGlobalSettingsForEvent,
  weddingKindRowsForEventSlug,
} from "@/lib/wedding-events/event-content";
import { isMissingColumnError } from "@/modules/admin/queries/list-guests";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import { getFamilyGroupForGuest } from "@/modules/guest/queries/family-group";
import {
  fetchWeddingMenuOptions,
  fetchWeddingMenuOptionsByEvent,
} from "@/lib/menu/queries/menu-options";
import { fetchGuestMealChoicesForGuests } from "@/lib/menu/queries/guest-meal-choices";
import { emptyMenuCatalog, type GuestMealChoiceRow, type WeddingMenuCatalog } from "@/lib/menu/types";
import {
  normalizeInvitationContent,
  type InvitationContent,
  type PartyAudioMissingBehavior,
  type WeddingContentRow,
} from "@/lib/invitation/normalize-invitation-content";
import { withPrimaryEventLocationFallback } from "@/lib/invitation/resolve-memories-content";

export type { InvitationContent, PartyAudioMissingBehavior };

const THEME_SETTING_KEYS = [
  "invitation_style_preset",
  "primary_color",
  "secondary_color",
  "accent_color",
  "background_color",
  "invitation_font_display",
  "invitation_font_serif",
  "invitation_font_sans",
  "invitation_a_theme_config",
  "invitation_b_theme_config",
] as const;

export const getInvitationData = cache(async function getInvitationData(userId: string): Promise<{
  content: InvitationContent;
  slug: TemplateSlug | null;
  theme: ResolvedTheme;
  guestRsvp: GuestRsvpState;
  eventRsvps: EventGuestRsvpState[];
  familyGroup: FamilyGroupRsvp | null;
  menuCatalog: WeddingMenuCatalog;
  /** Per-event menu catalog, keyed by wedding_event_id. Falls back to `menuCatalog` (primary). */
  menuCatalogByEventId: Record<string, WeddingMenuCatalog>;
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>;
  /** Per-event resolved content (global base + per-event overlay), keyed by wedding_event_id. */
  eventContents: Record<string, InvitationContent>;
} | null> {
  const supabase = await createClient();

  const guestSelectExtended =
    "id, invitation_type_id, invitation_status, number_of_attendees, vegetarian_attendees, is_vegetarian, max_attendees, confirmed_at, declined_at, confirmation_notes, reception_rsvp_status, reception_attendees, reception_confirmed_at, reception_declined_at, attends_party";

  const guestRaw = await loadGuestRowForAuthUser(userId, guestSelectExtended);
  if (!guestRaw?.invitation_type_id) return null;

  const guestRow = guestRaw as {
    id: string;
    invitation_type_id: string;
    invitation_status: string | null;
    number_of_attendees: number | null;
    vegetarian_attendees: number | null;
    is_vegetarian: boolean | null;
    max_attendees: number | null;
    confirmed_at: string | null;
    declined_at: string | null;
    confirmation_notes: string | null;
    reception_rsvp_status: string | null;
    reception_attendees: number | null;
    reception_confirmed_at: string | null;
    reception_declined_at: string | null;
    attends_party: boolean | null;
  };

  const invitationTypeId = guestRow.invitation_type_id;

  const [typeResult, settingsResult] = await Promise.all([
    supabase.from("invitation_types").select("slug").eq("id", invitationTypeId).single(),
    supabase
      .from("site_settings")
      .select("key, value")
      .in("key", [
        "couple_names",
        "wedding_date",
        "ceremony_time",
        "music_enabled",
        ...THEME_SETTING_KEYS,
      ]),
  ]);

  if (!typeResult.data) return null;

  const slug = typeResult.data.slug as TemplateSlug | null;
  const isTypeB = slug === "invitation_type_b";

  let typeAId: string | null = null;
  if (isTypeB) {
    const { data: typeA } = await supabase
      .from("invitation_types")
      .select("id")
      .eq("slug", "invitation_type_a")
      .single();
    typeAId = typeA?.id ?? null;
  }

  const contentTypeIdForPhotos = isTypeB && typeAId ? typeAId : invitationTypeId;

  const [contentResult, typeBContentResult, photosResult] = await Promise.all([
    adminClient
      .from("wedding_content")
      .select("key, value")
      .eq("invitation_type_id", isTypeB && typeAId ? typeAId : invitationTypeId),
    isTypeB
      ? adminClient.from("wedding_content").select("key, value").eq("invitation_type_id", invitationTypeId)
      : Promise.resolve({ data: [] }),
    adminClient
      .from("invitation_photos")
      .select("id, url, caption, display_order, memories_section")
      .eq("invitation_type_id", contentTypeIdForPhotos)
      .order("display_order"),
  ]);

  const mergedRows = mergePart1AndTypeBOverlay(
    (contentResult.data ?? []) as WeddingContentRow[],
    (typeBContentResult.data ?? []) as WeddingContentRow[],
    isTypeB
  );

  const settingsMap = Object.fromEntries(
    (settingsResult.data ?? []).map((r) => [r.key, r.value])
  );

  const { content: rawContent } = normalizeInvitationContent(
    mergedRows,
    (settingsResult.data ?? []) as WeddingContentRow[],
    (photosResult.data ?? []) as InvitationPhoto[]
  );

  const content = withProxiedR2Audio(rawContent);

  const theme = resolveTheme(slug ?? "invitation_type_a", settingsMap);

  const guestRsvp: GuestRsvpState = {
    id: guestRow.id,
    invitation_status: (guestRow.invitation_status ?? "pending") as GuestRsvpState["invitation_status"],
    number_of_attendees: guestRow.number_of_attendees ?? 1,
    vegetarian_attendees: guestRow.vegetarian_attendees ?? 0,
    is_vegetarian: guestRow.is_vegetarian ?? null,
    max_attendees: guestRow.max_attendees ?? 1,
    confirmed_at: guestRow.confirmed_at ?? null,
    declined_at: guestRow.declined_at ?? null,
    confirmation_notes: guestRow.confirmation_notes ?? null,
    reception_rsvp_status: (guestRow.reception_rsvp_status ?? "pending") as GuestRsvpState["reception_rsvp_status"],
    reception_attendees: guestRow.reception_attendees ?? 0,
    reception_confirmed_at: guestRow.reception_confirmed_at ?? null,
    reception_declined_at: guestRow.reception_declined_at ?? null,
    attends_party: guestRow.attends_party ?? null,
  };

  const familyGroupPromise = getFamilyGroupForGuest(guestRow.id);

  let eventRsvps: EventGuestRsvpState[] = [];
  const eventContents: Record<string, InvitationContent> = {};
  let invitedEventIds: string[] = [];

  if (isMultiEventWeddingEnabled()) {
    const partSelectExtended =
      "wedding_event_id, invited, max_attendees, rsvp_status, number_of_attendees, vegetarian_attendees, is_vegetarian, attends_party, confirmation_notes";
    const partSelectBase =
      "wedding_event_id, invited, max_attendees, rsvp_status, number_of_attendees, vegetarian_attendees, confirmation_notes";

    let { data: parts, error: partError } = await adminClient
      .from("guest_event_participation")
      .select(partSelectExtended)
      .eq("guest_id", guestRow.id)
      .eq("invited", true);

    if (partError && isMissingColumnError(partError.message)) {
      const fallback = await adminClient
        .from("guest_event_participation")
        .select(partSelectBase)
        .eq("guest_id", guestRow.id)
        .eq("invited", true);
      parts =
        fallback.data?.map((p) => ({ ...p, is_vegetarian: null, attends_party: null })) ?? null;
    }

    const eventIds = [...new Set((parts ?? []).map((p) => p.wedding_event_id))];
    invitedEventIds = eventIds;
    const { data: eventRows } = eventIds.length
      ? await adminClient
          .from("wedding_events")
          .select(
            "id, slug, name, sort_order, event_date, event_time, venue_name, venue_address, venue_latitude, venue_longitude"
          )
          .in("id", eventIds)
      : { data: [] };

    const eventById = Object.fromEntries((eventRows ?? []).map((e) => [e.id, e]));

    // Resolve per-event content: global base → event structured columns → per-event CMS overlay.
    const globalPhotos = (photosResult.data ?? []) as InvitationPhoto[];
    await Promise.all(
      (eventRows ?? []).map(async (ev) => {
        const structuredRows: WeddingContentRow[] = [
          ...weddingKindRowsForEventSlug(ev.slug),
        ];
        if (ev.event_date) structuredRows.push({ key: "wedding_date", value: ev.event_date });
        if (ev.event_time) structuredRows.push({ key: "ceremony_time", value: ev.event_time });
        if (ev.venue_name) structuredRows.push({ key: "venue_name", value: ev.venue_name });
        if (ev.venue_address) structuredRows.push({ key: "venue_address", value: ev.venue_address });
        if (ev.venue_latitude != null)
          structuredRows.push({ key: "venue_lat", value: String(ev.venue_latitude) });
        if (ev.venue_longitude != null)
          structuredRows.push({ key: "venue_lng", value: String(ev.venue_longitude) });

        const cmsRows = await getEventContentRows(supabase, ev.id);
        const eventOverlayRows = [...structuredRows, ...cmsRows];
        // CMS rows last so they win over the event's structured columns.
        const overlaid = overlayEventContent(mergedRows, eventOverlayRows);

        const eventPhotos = await getEventPhotos(supabase, ev.id);
        const photos = mergeEventPhotosBySection(globalPhotos, eventPhotos);

        const settingsForEvent = filterGlobalSettingsForEvent(
          (settingsResult.data ?? []) as WeddingContentRow[],
          cmsRows
        );

        eventContents[ev.id] = withProxiedR2Audio(
          normalizeInvitationContent(overlaid, settingsForEvent, photos).content
        );
      })
    );

    eventRsvps = (parts ?? [])
      .map((p) => {
        const ev = eventById[p.wedding_event_id];
        if (!ev) return null;
        return {
          weddingEventId: p.wedding_event_id,
          eventSlug: ev.slug,
          eventName: ev.name,
          invited: p.invited,
          rsvpStatus: (p.rsvp_status ?? "pending") as EventGuestRsvpState["rsvpStatus"],
          numberOfAttendees: p.number_of_attendees ?? 0,
          vegetarianAttendees: p.vegetarian_attendees ?? 0,
          isVegetarian: p.is_vegetarian ?? null,
          maxAttendees: p.max_attendees ?? guestRow.max_attendees ?? 1,
          confirmationNotes: p.confirmation_notes ?? null,
          attendsParty: p.attends_party ?? null,
        };
      })
      .filter((x): x is EventGuestRsvpState => x !== null)
      .sort((a, b) => {
        const as = eventById[a.weddingEventId]?.sort_order ?? 0;
        const bs = eventById[b.weddingEventId]?.sort_order ?? 0;
        return as - bs;
      });
  }

  const familyGroup = await familyGroupPromise;

  // Menú por evento: cada evento (Civil/Religiosa) tiene su propio catálogo.
  const { data: primaryEventRow } = await adminClient
    .from("wedding_events")
    .select("id")
    .eq("is_primary", true)
    .maybeSingle();
  const primaryEventId = primaryEventRow?.id ?? null;

  const menuCatalogEventIds = [
    ...new Set([...(primaryEventId ? [primaryEventId] : []), ...invitedEventIds]),
  ];
  const menuCatalogByEventId = menuCatalogEventIds.length
    ? await fetchWeddingMenuOptionsByEvent(menuCatalogEventIds)
    : {};
  const menuCatalog =
    (primaryEventId ? menuCatalogByEventId[primaryEventId] : undefined) ??
    Object.values(menuCatalogByEventId)[0] ??
    emptyMenuCatalog();

  const mealGuestIds = [guestRow.id];
  if (familyGroup) {
    for (const m of familyGroup.members) {
      if (!mealGuestIds.includes(m.id)) mealGuestIds.push(m.id);
    }
  }
  const mealRows = await fetchGuestMealChoicesForGuests(mealGuestIds);
  const mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]> = {};
  for (const row of mealRows) {
    (mealChoicesByGuestId[row.guest_id] ??= []).push(row);
  }

  let resolvedContent = content;
  if (
    !resolvedContent.ceremony_time?.trim() &&
    !resolvedContent.venue_name?.trim() &&
    !resolvedContent.venue_address?.trim()
  ) {
    const { data: primaryEvent } = await adminClient
      .from("wedding_events")
      .select("event_time, venue_name, venue_address, venue_latitude, venue_longitude")
      .eq("is_primary", true)
      .maybeSingle();
    resolvedContent = withPrimaryEventLocationFallback(resolvedContent, primaryEvent);
  }

  return {
    content: resolvedContent,
    slug,
    theme,
    guestRsvp,
    eventRsvps,
    familyGroup,
    menuCatalog,
    menuCatalogByEventId,
    mealChoicesByGuestId,
    eventContents,
  };
});

export async function getInvitationDataBySlug(
  slug: TemplateSlug,
  eventSlug?: string,
  /** Admin preview: forzar un preset sin tocar la config global (site_settings). */
  forcePreset?: string
): Promise<{
  content: InvitationContent;
  slug: TemplateSlug;
  theme: ResolvedTheme;
  menuCatalog: WeddingMenuCatalog;
} | null> {
  const supabase = await createClient();

  const isTypeB = slug === "invitation_type_b";

  const [{ data: invType }, typeAResult] = await Promise.all([
    supabase.from("invitation_types").select("id, slug").eq("slug", slug).single(),
    isTypeB
      ? supabase.from("invitation_types").select("id").eq("slug", "invitation_type_a").single()
      : Promise.resolve({ data: null }),
  ]);

  if (!invType) return null;

  const typeAId = (typeAResult as { data: { id: string } | null }).data?.id ?? null;
  const part1TypeId = isTypeB && typeAId ? typeAId : invType.id;

  const SETTINGS_KEYS = [
    "couple_names",
    "wedding_date",
    "ceremony_time",
    "music_enabled",
    "invitation_style_preset",
    "primary_color",
    "secondary_color",
    "accent_color",
    "background_color",
    "invitation_font_display",
    "invitation_font_serif",
    "invitation_font_sans",
    "invitation_a_theme_config",
    "invitation_b_theme_config",
  ] as const;

  const [part1ContentResult, part2ContentResult, settingsResult, photosResult] = await Promise.all([
    supabase.from("wedding_content").select("key, value").eq("invitation_type_id", part1TypeId),
    isTypeB
      ? supabase.from("wedding_content").select("key, value").eq("invitation_type_id", invType.id)
      : Promise.resolve({ data: [] }),
    supabase.from("site_settings").select("key, value").in("key", [...SETTINGS_KEYS]),
    supabase
      .from("invitation_photos")
      .select("id, url, caption, display_order, memories_section")
      .eq("invitation_type_id", part1TypeId)
      .order("display_order"),
  ]);

  let mergedRows: WeddingContentRow[] = mergePart1AndTypeBOverlay(
    (part1ContentResult.data ?? []) as WeddingContentRow[],
    (part2ContentResult.data ?? []) as WeddingContentRow[],
    isTypeB
  );

  let previewPhotos = (photosResult.data ?? []) as InvitationPhoto[];
  let settingsRows = (settingsResult.data ?? []) as WeddingContentRow[];
  let previewEventId: string | null = null;

  // Admin preview: superpone el contenido + galería por evento igual que ven los
  // invitados. Con un evento explícito (?event=slug) usa ese; sin él, usa el
  // evento primario, porque `resolveMemoriesInvitationContent` (lado cliente)
  // resuelve al evento primario/primero invitado. Sin esto, el preview mostraba
  // el `wedding_content` base sin overlay y no coincidía con /invite.
  if (isMultiEventWeddingEnabled()) {
    const { data: ev } = eventSlug
      ? await supabase
          .from("wedding_events")
          .select(
            "id, slug, event_date, event_time, venue_name, venue_address, venue_latitude, venue_longitude"
          )
          .eq("slug", eventSlug)
          .maybeSingle()
      : await supabase
          .from("wedding_events")
          .select(
            "id, slug, event_date, event_time, venue_name, venue_address, venue_latitude, venue_longitude"
          )
          .eq("is_primary", true)
          .maybeSingle();
    if (ev) {
      previewEventId = ev.id;
      const structuredRows: WeddingContentRow[] = [
        ...weddingKindRowsForEventSlug(ev.slug),
      ];
      if (ev.event_date) structuredRows.push({ key: "wedding_date", value: ev.event_date });
      if (ev.event_time) structuredRows.push({ key: "ceremony_time", value: ev.event_time });
      if (ev.venue_name) structuredRows.push({ key: "venue_name", value: ev.venue_name });
      if (ev.venue_address) structuredRows.push({ key: "venue_address", value: ev.venue_address });
      if (ev.venue_latitude != null)
        structuredRows.push({ key: "venue_lat", value: String(ev.venue_latitude) });
      if (ev.venue_longitude != null)
        structuredRows.push({ key: "venue_lng", value: String(ev.venue_longitude) });

      const cmsRows = await getEventContentRows(supabase, ev.id);
      const eventOverlayRows = [...structuredRows, ...cmsRows];
      mergedRows = overlayEventContent(mergedRows, eventOverlayRows);

      const eventPhotos = await getEventPhotos(supabase, ev.id);
      previewPhotos = mergeEventPhotosBySection(previewPhotos, eventPhotos);

      settingsRows = filterGlobalSettingsForEvent(settingsRows, cmsRows);
    }
  }

  const settingsMap = Object.fromEntries(
    settingsRows.map((r) => [r.key, r.value ?? ""])
  );

  if (forcePreset) {
    settingsMap["invitation_style_preset"] = forcePreset;
  }

  const content = withProxiedR2Audio(
    normalizeInvitationContent(mergedRows, settingsRows, previewPhotos).content
  );

  const theme = resolveTheme(slug, settingsMap);

  // Menú del evento previsualizado; si no hay evento, usa el primario.
  let menuEventId = previewEventId;
  if (!menuEventId) {
    const { data: primaryEventRow } = await supabase
      .from("wedding_events")
      .select("id")
      .eq("is_primary", true)
      .maybeSingle();
    menuEventId = primaryEventRow?.id ?? null;
  }
  const menuCatalog = menuEventId
    ? await fetchWeddingMenuOptions(menuEventId)
    : emptyMenuCatalog();

  return { content, slug, theme, menuCatalog };
}
