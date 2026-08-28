import "server-only";

import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { resolveMemoriesInvitationContent } from "@/lib/invitation/resolve-memories-content";
import { getInvitationData } from "@/modules/invitation/queries";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import { resolveSeatingEventId } from "@/lib/wedding-events/resolve-seating-event";
import type { GuestMealChoiceRow, WeddingMenuCatalog } from "@/lib/menu/types";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { InvitationTypeSlug } from "@/types/database";
import { resolveLuxuryHubPwaEnabled } from "@/lib/feature-flags/luxury-hub-pwa";
import { readHubOrdenForceLive } from "@/lib/guest-hub/hub-orden-live";
import { readHubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import {
  getGuestHubDayTimeline,
  type GuestHubDayTimelineEvent,
} from "@/modules/guest/queries/guest-hub-timeline";
import type { GuestHubBingo } from "@/modules/bingo/queries/bingo";
import {
  resolveGuestHubEvents,
  type GuestHubEventScope,
} from "@/lib/wedding-events/resolve-hub-events";
import { resolveDefaultEventTabId } from "@/lib/wedding-events/resolve-active-event";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { buildHubGuestScope, type HubGuestScope } from "@/lib/guest-hub/hub-guest-scope";
import { isPartyModeEnabled } from "@/lib/party-mode/server";

export type { HubGuestScope };

export type { GuestHubBingo, GuestHubEventScope };

export type { GuestHubDayTimelineEvent };

export type GuestSeatingInfo = {
  tableName: string;
  tableNumber: number | null;
  seatNumber: number | null;
} | null;

export type GuestHubSeatingMember = {
  guestId: string;
  name: string;
  isSelf: boolean;
  seating: GuestSeatingInfo;
};

export type GuestHubSeating = {
  self: GuestSeatingInfo;
  familyGroupName: string | null;
  members: GuestHubSeatingMember[];
};

export type GuestHubGalleryImage = {
  id: string;
  url: string;
  caption: string | null;
  uploader_name: string | null;
  gallery_tier: "a" | "b";
  source: string;
  wedding_event_id: string | null;
  width: number | null;
  height: number | null;
  created_at: string | null;
};

export type GuestHubGallery = {
  weddingEventId: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  images: GuestHubGalleryImage[];
  privateImages: GuestHubGalleryImage[];
  inviteType: "a" | "b";
  uploaderName: string;
};

export type GuestHubData = {
  content: InvitationContent;
  /** Per-event invitation content (Civil / Religiosa) for hub tabs and copy. */
  eventContents: Record<string, InvitationContent>;
  theme: ResolvedTheme;
  guestRsvp: GuestRsvpState;
  guestName: string;
  eventRsvps: EventGuestRsvpState[];
  familyGroup: FamilyGroupRsvp | null;
  menuCatalog: WeddingMenuCatalog;
  /** Per-event menu catalog (Civil / Religiosa), keyed by wedding_event_id. */
  menuCatalogByEventId: Record<string, WeddingMenuCatalog>;
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>;
  seating: GuestSeatingInfo;
  hubSeating: GuestHubSeating;
  hubEvents: GuestHubEventScope[];
  initialHubEventId: string;
  galleryByEventId: Record<string, GuestHubGallery>;
  luxuryPwaEnabled: boolean;
  dayTimelineByEventId: Record<string, GuestHubDayTimelineEvent[]>;
  hubOrdenForceLive: boolean;
  hubOrdenScheduledTest: HubOrdenScheduledTestState;
  bingoByEventId: Record<string, GuestHubBingo>;
  isPartyMode: boolean;
  hubGuestScope: HubGuestScope;
  inviteTypeSlug: InvitationTypeSlug;
};

async function loadSeatingForGuestIds(
  guestIds: string[],
  weddingEventId: string | null
): Promise<Map<string, GuestSeatingInfo>> {
  const result = new Map<string, GuestSeatingInfo>();
  if (guestIds.length === 0) return result;

  let assignmentQuery = adminClient
    .from("table_assignments")
    .select("guest_id, seat_number, table_id")
    .in("guest_id", guestIds);

  if (weddingEventId) {
    assignmentQuery = assignmentQuery.eq("wedding_event_id", weddingEventId);
  }

  const { data: assignments, error } = await assignmentQuery;
  if (error) throw error;
  if (!assignments?.length) return result;

  const tableIds = [...new Set(assignments.map((a) => a.table_id))];
  const { data: tables, error: tableError } = await adminClient
    .from("wedding_tables")
    .select("id, name, table_number")
    .in("id", tableIds);

  if (tableError) throw tableError;
  const tableById = new Map((tables ?? []).map((t) => [t.id, t]));

  for (const row of assignments) {
    const table = tableById.get(row.table_id);
    if (!table) continue;
    result.set(row.guest_id, {
      tableName: table.name,
      tableNumber: table.table_number,
      seatNumber: row.seat_number,
    });
  }

  return result;
}

export async function getGuestTableAssignment(guestId: string): Promise<GuestSeatingInfo> {
  const weddingEventId = await resolveSeatingEventId();
  const map = await loadSeatingForGuestIds([guestId], weddingEventId);
  return map.get(guestId) ?? null;
}

export async function getGuestHubSeating(
  guestId: string,
  guestName: string,
  familyGroup: FamilyGroupRsvp | null
): Promise<GuestHubSeating> {
  const weddingEventId = await resolveSeatingEventId();
  const hasFamily = familyGroup && familyGroup.members.length > 1;
  const memberSpecs = hasFamily
    ? familyGroup.members.map((m) => ({ id: m.id, name: m.name }))
    : [{ id: guestId, name: guestName }];

  const seatingByGuest = await loadSeatingForGuestIds(
    memberSpecs.map((m) => m.id),
    weddingEventId
  );

  const members: GuestHubSeatingMember[] = memberSpecs.map((m) => ({
    guestId: m.id,
    name: m.name,
    isSelf: m.id === guestId,
    seating: seatingByGuest.get(m.id) ?? null,
  }));

  return {
    self: seatingByGuest.get(guestId) ?? null,
    familyGroupName: hasFamily ? familyGroup.name : null,
    members,
  };
}

export async function fetchGuestHubGallery(
  inviteTypeSlug: InvitationTypeSlug,
  weddingEventId: string,
  eventName: string,
): Promise<Omit<GuestHubGallery, "inviteType" | "uploaderName">> {
  const supabase = await createClient();
  const isTypeB = inviteTypeSlug === "invitation_type_b";

  const imagesQuery = supabase
    .from("gallery_images")
    .select("id, url, caption, uploader_name, gallery_tier, source, wedding_event_id, width, height, created_at")
    .eq("status", "approved")
    .eq("wedding_event_id", weddingEventId)
    .order("created_at", { ascending: false });

  if (!isTypeB) {
    imagesQuery.eq("gallery_tier", "a");
  }

  // Los ajustes y las fotos no dependen entre sí. Encadenarlas costaba un
  // round-trip entero de más cada vez que se abre la pestaña.
  const [{ data: settingsRows }, { data: rows }] = await Promise.all([
    supabase
      .from("site_settings")
      .select("key, value")
      .in("key", ["gallery_enabled", "gallery_title", "gallery_subtitle"]),
    imagesQuery,
  ]);

  const settings = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, r.value]));
  const enabled = settings.gallery_enabled === "true";
  const baseTitle = settings.gallery_title?.trim() || "Galería";
  const title = `${baseTitle} — ${eventName}`;
  const subtitle = settings.gallery_subtitle?.trim() || "";

  if (!enabled) {
    return { weddingEventId, enabled: false, title, subtitle, images: [], privateImages: [] };
  }

  const all = (rows ?? []) as Array<{
    id: string;
    url: string;
    caption: string | null;
    uploader_name: string | null;
    gallery_tier: "a" | "b";
    source: string;
    wedding_event_id: string | null;
    width: number | null;
    height: number | null;
    created_at: string | null;
  }>;

  const mapRow = (img: typeof all[0]): GuestHubGalleryImage => ({
    id: img.id,
    url: img.url,
    caption: img.caption,
    uploader_name: img.uploader_name,
    gallery_tier: img.gallery_tier as "a" | "b",
    source: (img.source as string) ?? "gallery",
    wedding_event_id: img.wedding_event_id,
    width: img.width,
    height: img.height,
    created_at: img.created_at,
  });

  const images = all.filter((img) => img.gallery_tier === "a").map(mapRow);
  const privateImages = isTypeB
    ? all.filter((img) => img.gallery_tier === "b").map(mapRow)
    : [];

  return { weddingEventId, enabled: true, title, subtitle, images, privateImages };
}

export async function getGuestHubData(userId: string): Promise<GuestHubData | null> {
  const invitation = await getInvitationData(userId);
  if (!invitation) return null;

  const guestId = invitation.guestRsvp.id;

  const supabase = await createClient();
  const { data: guestRow } = await adminClient
    .from("guests")
    .select("name, invitation_types(slug)")
    .eq("id", guestId)
    .maybeSingle();

  const guestName = (guestRow as { name?: string } | null)?.name?.trim() || "Invitado";
  const rawSlug = (
    guestRow as { invitation_types?: { slug?: string } | null } | null
  )?.invitation_types?.slug;
  const inviteTypeSlug: InvitationTypeSlug =
    rawSlug === "invitation_type_b" ? "invitation_type_b" : "invitation_type_a";

  // Load timeline per invited event so civil guests see civil timeline, not religious.
  const invitedEventIds = invitation.eventRsvps
    .filter((e) => e.invited)
    .map((e) => e.weddingEventId);

  const timelinesPromise: Promise<Array<readonly [string, GuestHubDayTimelineEvent[]]>> =
    invitedEventIds.length > 0
      ? Promise.all(invitedEventIds.map((id) => getGuestHubDayTimeline(id).then((t) => [id, t] as const)))
      : Promise.resolve([]);

  const primaryEvent = await getPrimaryEvent();
  const primaryEventId = primaryEvent?.id ?? null;
  const hubGuestScope = buildHubGuestScope(
    invitation.eventRsvps,
    primaryEventId,
    invitation.familyGroup,
    inviteTypeSlug,
    invitation.guestRsvp.attends_party
  );

  const [luxuryRow, hubSeating, timelineEntries, hubOrdenForceLive, hubOrdenScheduledTest, hubEvents, partyMode] =
    await Promise.all([
      supabase
        .from("site_settings")
        .select("value")
        .eq("key", "luxury_hub_pwa_enabled")
        .maybeSingle(),
      getGuestHubSeating(guestId, guestName, invitation.familyGroup),
      timelinesPromise,
      readHubOrdenForceLive(),
      readHubOrdenScheduledTestState(),
      resolveGuestHubEvents(invitation.eventRsvps, invitation.eventContents),
      isPartyModeEnabled(),
    ]);

  const dayTimelineByEventId: Record<string, GuestHubDayTimelineEvent[]> =
    Object.fromEntries(timelineEntries);

  const luxuryPwaEnabled = resolveLuxuryHubPwaEnabled(luxuryRow.data?.value);

  const initialHubEventId =
    resolveDefaultEventTabId(invitation.eventRsvps, invitation.eventContents) ??
    hubEvents[0]?.weddingEventId ??
    "";

  return {
    content: resolveMemoriesInvitationContent(
      invitation.content,
      invitation.eventRsvps,
      invitation.eventContents
    ),
    eventContents: invitation.eventContents,
    theme: invitation.theme,
    guestRsvp: invitation.guestRsvp,
    guestName,
    eventRsvps: invitation.eventRsvps,
    familyGroup: invitation.familyGroup,
    menuCatalog: invitation.menuCatalog,
    menuCatalogByEventId: invitation.menuCatalogByEventId,
    mealChoicesByGuestId: invitation.mealChoicesByGuestId,
    seating: hubSeating.self,
    hubSeating,
    hubEvents,
    initialHubEventId,
    galleryByEventId: {},
    luxuryPwaEnabled,
    dayTimelineByEventId,
    hubOrdenForceLive,
    hubOrdenScheduledTest,
    bingoByEventId: {},
    isPartyMode: partyMode,
    hubGuestScope,
    inviteTypeSlug,
  };
}
