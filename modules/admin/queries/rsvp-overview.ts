import { createClient } from "@/lib/supabase/server";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import {
  getEventRsvpAdminRows,
  deriveEventRsvpKpisFromRows,
} from "@/lib/wedding-events/event-scoped-queries";
import { fetchMenuCatalogAdmin } from "@/modules/admin/queries/menu-options";
import { buildMealSummary } from "@/lib/menu/meal-summary";
import { emptyMenuCatalog, type GuestMealChoiceRow } from "@/lib/menu/types";
import type { InvitationStatus } from "@/types/database";

const MEAL_CHOICE_ADMIN_SELECT =
  "id, guest_id, wedding_event_id, attendee_slot, is_vegetarian, entrada_diet, entrada_option, principal_diet, principal_option, postre_diet, postre_option";

export type RsvpEventProgress = {
  eventId: string;
  eventName: string;
  eventSlug: string;
  totalInvited: number;
  confirmed: number;
  pending: number;
  declined: number;
  remaining: number;
  confirmedPct: number;
  remainingPct: number;
};

export type RsvpOverviewTableRow = {
  guestId: string;
  guestName: string;
  username: string | null;
  familyGroup: string | null;
  approvalStatus: string;
  eventId: string;
  eventName: string;
  eventSlug: string;
  rsvpStatus: InvitationStatus;
  attendees: number;
  maxAttendees: number;
  mealSummary: string | null;
  message: string | null;
};

export type RsvpOverviewData = {
  events: RsvpEventProgress[];
  rows: RsvpOverviewTableRow[];
};

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export async function fetchRsvpOverview(options?: {
  eventId?: string;
  preloadedLegacyGuests?: Array<{
    id: string;
    name: string;
    username: string | null;
    family_group: string | null;
    approval_status: string;
    invitation_status: string;
    number_of_attendees: number | null;
    max_attendees: number | null;
    confirmation_notes: string | null;
  }>;
}): Promise<RsvpOverviewData> {
  const supabase = await createClient();
  const multi = isMultiEventWeddingEnabled();
  const allEvents = multi ? await getWeddingEventsAdmin() : [];
  const activeEvents = allEvents.filter((e) => e.is_active);
  const scopedEvents = options?.eventId
    ? activeEvents.filter((e) => e.id === options.eventId)
    : activeEvents;

  const primaryEvent =
    scopedEvents.find((e) => e.is_primary) ??
    activeEvents.find((e) => e.is_primary) ??
    scopedEvents[0] ??
    activeEvents[0];

  if (!multi || scopedEvents.length === 0) {
    const { data: guests, error } = options?.preloadedLegacyGuests
      ? { data: options.preloadedLegacyGuests, error: null }
      : await supabase
          .from("guests")
          .select(
            "id, name, username, family_group, approval_status, invitation_status, number_of_attendees, max_attendees, confirmation_notes"
          )
          .eq("active", true)
          .is("deleted_at", null)
          .order("name");

    if (error) throw new Error(error.message);

    const guestList = guests ?? [];
    const confirmed = guestList.filter((g) => g.invitation_status === "confirmed");
    const pending = guestList.filter((g) => g.invitation_status === "pending");
    const declined = guestList.filter((g) => g.invitation_status === "declined");
    const total = guestList.length;

    const [catalog, choicesResult] = await Promise.all([
      primaryEvent ? fetchMenuCatalogAdmin(primaryEvent.id) : Promise.resolve(emptyMenuCatalog()),
      (() => {
        let q = supabase.from("guest_meal_choices").select(MEAL_CHOICE_ADMIN_SELECT);
        if (primaryEvent) q = q.eq("wedding_event_id", primaryEvent.id);
        return q;
      })(),
    ]);

    if (choicesResult.error) throw new Error(choicesResult.error.message);

    const choicesByGuest = new Map<string, GuestMealChoiceRow[]>();
    for (const row of (choicesResult.data ?? []) as GuestMealChoiceRow[]) {
      const list = choicesByGuest.get(row.guest_id) ?? [];
      list.push(row);
      choicesByGuest.set(row.guest_id, list);
    }

    const eventName = primaryEvent?.name ?? "Boda";
    const eventSlug = primaryEvent?.slug ?? "religious";
    const eventId = primaryEvent?.id ?? "legacy";

    const events: RsvpEventProgress[] = [
      {
        eventId,
        eventName,
        eventSlug,
        totalInvited: total,
        confirmed: confirmed.length,
        pending: pending.length,
        declined: declined.length,
        remaining: pending.length,
        confirmedPct: pct(confirmed.length, total),
        remainingPct: pct(pending.length, total),
      },
    ];

    const rows: RsvpOverviewTableRow[] = guestList.map((g) => ({
      guestId: g.id,
      guestName: g.name,
      username: g.username,
      familyGroup: g.family_group,
      approvalStatus: g.approval_status,
      eventId,
      eventName,
      eventSlug,
      rsvpStatus: g.invitation_status as InvitationStatus,
      attendees: g.number_of_attendees ?? 0,
      maxAttendees: g.max_attendees ?? 1,
      mealSummary:
        g.invitation_status === "confirmed"
          ? buildMealSummary(catalog, choicesByGuest.get(g.id) ?? [])
          : null,
      message: g.confirmation_notes,
    }));

    return { events, rows };
  }

  const eventResults = await Promise.all(
    scopedEvents.map(async (ev) => {
      const adminRows = await getEventRsvpAdminRows(ev.id);
      const kpis = deriveEventRsvpKpisFromRows(adminRows);
      return { event: ev, adminRows, kpis };
    })
  );

  const guestIds = [...new Set(eventResults.flatMap((r) => r.adminRows.map((row) => row.id)))];
  const { data: guestMeta, error: metaError } = guestIds.length
    ? await supabase
        .from("guests")
        .select("id, username, family_group, approval_status")
        .in("id", guestIds)
    : { data: [], error: null };

  if (metaError) throw new Error(metaError.message);

  const metaById = Object.fromEntries((guestMeta ?? []).map((g) => [g.id, g]));

  const confirmedGuestIds = [
    ...new Set(
      eventResults
        .filter((r) => r.event.id === primaryEvent?.id)
        .flatMap((r) => r.adminRows.filter((row) => row.status === "confirmed").map((row) => row.id))
    ),
  ];

  const [catalog, choicesResult] = await Promise.all([
    primaryEvent ? fetchMenuCatalogAdmin(primaryEvent.id) : Promise.resolve(emptyMenuCatalog()),
    confirmedGuestIds.length && primaryEvent
      ? supabase
          .from("guest_meal_choices")
          .select(MEAL_CHOICE_ADMIN_SELECT)
          .in("guest_id", confirmedGuestIds)
          .eq("wedding_event_id", primaryEvent.id)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (choicesResult.error) throw new Error(choicesResult.error.message);

  const choicesByGuest = new Map<string, GuestMealChoiceRow[]>();
  for (const row of (choicesResult.data ?? []) as GuestMealChoiceRow[]) {
    const list = choicesByGuest.get(row.guest_id) ?? [];
    list.push(row);
    choicesByGuest.set(row.guest_id, list);
  }

  const events: RsvpEventProgress[] = eventResults.map(({ event, kpis }) => ({
    eventId: event.id,
    eventName: event.name,
    eventSlug: event.slug,
    totalInvited: kpis.totalInvited,
    confirmed: kpis.confirmed,
    pending: kpis.pending,
    declined: kpis.declined,
    remaining: kpis.pending,
    confirmedPct: pct(kpis.confirmed, kpis.totalInvited),
    remainingPct: pct(kpis.pending, kpis.totalInvited),
  }));

  const rows: RsvpOverviewTableRow[] = eventResults.flatMap(({ event, adminRows }) =>
    adminRows.map((row) => {
      const meta = metaById[row.id];
      const isPrimary = event.id === primaryEvent?.id;
      return {
        guestId: row.id,
        guestName: row.name,
        username: meta?.username ?? row.username ?? null,
        familyGroup: meta?.family_group ?? null,
        approvalStatus: meta?.approval_status ?? "pending",
        eventId: event.id,
        eventName: event.name,
        eventSlug: event.slug,
        rsvpStatus: row.status,
        attendees: row.attendees,
        maxAttendees: row.max,
        mealSummary:
          isPrimary && row.status === "confirmed"
            ? buildMealSummary(catalog, choicesByGuest.get(row.id) ?? [])
            : null,
        message: row.notes,
      };
    })
  );

  rows.sort((a, b) => {
    const statusOrder = { pending: 0, confirmed: 1, declined: 2 };
    const statusDiff = statusOrder[a.rsvpStatus] - statusOrder[b.rsvpStatus];
    if (statusDiff !== 0) return statusDiff;
    const eventDiff = a.eventName.localeCompare(b.eventName, "es");
    if (eventDiff !== 0) return eventDiff;
    return a.guestName.localeCompare(b.guestName, "es");
  });

  return { events, rows };
}
