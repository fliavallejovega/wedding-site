import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { formatCrDate, formatCrDateTime } from "@/lib/admin/format-cr-datetime";
import type { InvitationStatus } from "@/types/database";
import type { RsvpGuestSummary } from "@/lib/wedding-events/rsvp-dashboard";
import { getPrimaryEvent, getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { getPaymentLedger, round2 } from "@/modules/wedding/queries/payments";
import { resolveParticipationRsvpForAdmin } from "@/lib/wedding-events/resolve-participation";
import {
  getPrimaryEventId,
  guestInvitedToEvent,
  listGuestsForEvent,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "@/lib/wedding-events/guest-invited";

export interface EventRsvpKpis {
  totalInvited: number;
  confirmed: number;
  pending: number;
  declined: number;
  totalAttendees: number;
  notLoggedIn: number;
  needsFollowUp: number;
}

export type EventRsvpAdminRow = {
  id: string;
  name: string;
  username: string | null;
  status: InvitationStatus;
  attendees: number;
  max: number;
  confirmedAt: string | null;
  declinedAt: string | null;
  attendsParty: boolean | null;
  notes: string | null;
  approvalStatus: string;
  phone: string | null;
  hasLoggedIn: boolean;
  firstLoginAtLabel: string | null;
  whatsappSentLabel: string | null;
  whatsappFollowupLabel: string | null;
  confirmedAtLabel: string | null;
  canResendWhatsApp: boolean;
};

function buildParticipationMap(
  parts: {
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
  }[]
): GuestParticipationMap {
  const map: GuestParticipationMap = {};
  for (const p of parts) {
    if (!map[p.guest_id]) map[p.guest_id] = {};
    map[p.guest_id][p.wedding_event_id] = { invited: Boolean(p.invited) };
  }
  return map;
}

/** RSVP admin rows — same invite rules as /admin/guests event filter (guestInvitedToEvent). */
export async function getEventRsvpAdminRows(weddingEventId: string): Promise<EventRsvpAdminRow[]> {
  const supabase = await createClient();
  const primary = await getPrimaryEvent();
  const isPrimaryEvent = primary?.id === weddingEventId;
  const activeEvents: WeddingEventRef[] = (await getWeddingEventsAdmin())
    .filter((e) => e.is_active)
    .map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      is_primary: e.is_primary,
    }));
  const eventIds = activeEvents.map((e) => e.id);

  const [guestsResult, partsResult, eventPartsResult] = await Promise.all([
    adminClient
      .from("guests")
      .select(
        "id, name, username, phone, approval_status, invitation_status, number_of_attendees, max_attendees, confirmation_notes, confirmed_at, declined_at, first_login_at, whatsapp_sent_at, whatsapp_followup_sent_at, attends_party"
      )
      .is("deleted_at", null),
    eventIds.length > 0
      ? supabase
          .from("guest_event_participation")
          .select(
            "guest_id, wedding_event_id, invited"
          )
          .in("wedding_event_id", eventIds)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("guest_event_participation")
      .select(
        "guest_id, rsvp_status, number_of_attendees, max_attendees, invited, confirmed_at, declined_at, confirmation_notes, attends_party"
      )
      .eq("wedding_event_id", weddingEventId),
  ]);

  if (guestsResult.error) throw new Error(guestsResult.error.message);
  if (partsResult.error) throw new Error(partsResult.error.message);
  if (eventPartsResult.error) throw new Error(eventPartsResult.error.message);

  const guests = guestsResult.data ?? [];
  const participationByGuest = buildParticipationMap(partsResult.data ?? []);
  const partByGuestId = Object.fromEntries(
    (eventPartsResult.data ?? []).map((p) => [p.guest_id, p])
  );

  const scopedGuests = listGuestsForEvent(
    guests,
    weddingEventId,
    activeEvents,
    participationByGuest
  );

  const rows: EventRsvpAdminRow[] = [];

  for (const g of scopedGuests) {
    const part = partByGuestId[g.id];
    const resolved = resolveParticipationRsvpForAdmin(
      part
        ? {
            invited: part.invited,
            rsvp_status: part.rsvp_status as InvitationStatus,
            number_of_attendees: part.number_of_attendees,
            max_attendees: part.max_attendees,
            confirmation_notes: part.confirmation_notes,
            confirmed_at: part.confirmed_at,
            declined_at: part.declined_at,
          }
        : null,
      isPrimaryEvent,
      {
        invitation_status: g.invitation_status as InvitationStatus,
        number_of_attendees: g.number_of_attendees,
        max_attendees: g.max_attendees,
        confirmation_notes: g.confirmation_notes,
        confirmed_at: g.confirmed_at,
        declined_at: g.declined_at,
      },
      {
        guestId: g.id,
        eventId: weddingEventId,
        weddingEvents: activeEvents,
        participationByGuest,
        primaryEventId: primary?.id ?? null,
      }
    );

    if (!resolved.invited) continue;

    rows.push({
      id: g.id,
      name: g.name,
      username: g.username,
      status: resolved.rsvp_status,
      attendees: resolved.number_of_attendees,
      max: resolved.max_attendees,
      confirmedAt: resolved.confirmed_at,
      declinedAt: resolved.declined_at,
      attendsParty: isPrimaryEvent
        ? (part?.attends_party ?? g.attends_party ?? null)
        : null,
      notes: resolved.confirmation_notes,
      approvalStatus: g.approval_status ?? "pending",
      phone: g.phone,
      hasLoggedIn: Boolean(g.first_login_at),
      firstLoginAtLabel: formatCrDateTime(g.first_login_at),
      whatsappSentLabel: formatCrDateTime(g.whatsapp_sent_at),
      whatsappFollowupLabel: formatCrDateTime(g.whatsapp_followup_sent_at),
      confirmedAtLabel: formatCrDate(resolved.confirmed_at ?? resolved.declined_at),
      canResendWhatsApp:
        g.approval_status === "approved" &&
        Boolean(g.phone?.trim()) &&
        Boolean(g.username),
    });
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export function deriveEventRsvpKpisFromRows(rows: EventRsvpAdminRow[]): EventRsvpKpis {
  const confirmed = rows.filter((r) => r.status === "confirmed");
  const pending = rows.filter((r) => r.status === "pending");
  const declined = rows.filter((r) => r.status === "declined");
  const notLoggedIn = rows.filter((r) => r.approvalStatus === "approved" && !r.hasLoggedIn);
  const needsFollowUp = rows.filter(
    (r) =>
      r.approvalStatus === "approved" &&
      (!r.hasLoggedIn || r.status === "pending") &&
      Boolean(r.phone?.trim())
  );

  return {
    totalInvited: rows.length,
    confirmed: confirmed.length,
    pending: pending.length,
    declined: declined.length,
    totalAttendees: confirmed.reduce((s, r) => s + r.attendees, 0),
    notLoggedIn: notLoggedIn.length,
    needsFollowUp: needsFollowUp.length,
  };
}

export async function getEventRsvpKpis(weddingEventId: string): Promise<EventRsvpKpis> {
  const rows = await getEventRsvpAdminRows(weddingEventId);
  return deriveEventRsvpKpisFromRows(rows);
}

export async function getEventSeatingKpis(weddingEventId: string): Promise<{
  tableCount: number;
  totalSeats: number;
  assignmentCount: number;
}> {
  const supabase = await createClient();

  const { data: tables } = await supabase
    .from("wedding_tables")
    .select("id, max_seats, element_type")
    .eq("wedding_event_id", weddingEventId);

  const realTables = (tables ?? []).filter((t) => t.element_type === "table");
  const totalSeats = realTables.reduce((s, t) => s + (t.max_seats ?? 0), 0);

  const tableIds = realTables.map((t) => t.id);
  let assignmentCount = 0;
  if (tableIds.length > 0) {
    const { count } = await supabase
      .from("table_assignments")
      .select("id", { count: "exact", head: true })
      .eq("wedding_event_id", weddingEventId)
      .in("table_id", tableIds);
    assignmentCount = count ?? 0;
  }

  return {
    tableCount: realTables.length,
    totalSeats,
    assignmentCount,
  };
}

export async function getEventTimelineCount(weddingEventId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("wedding_timeline_events")
    .select("id", { count: "exact", head: true })
    .eq("wedding_event_id", weddingEventId);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getEventBudgetTotals(weddingEventId: string | null): Promise<{
  itemCount: number;
  totalFinal: number;
  totalPaid: number;
}> {
  const supabase = await createClient();
  let q = supabase.from("wedding_budget_items").select("id, final_cost, estimated_budget");

  if (weddingEventId === null) {
    q = q.is("wedding_event_id", null);
  } else {
    q = q.eq("wedding_event_id", weddingEventId);
  }

  const [{ data, error }, ledger] = await Promise.all([q, getPaymentLedger()]);
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  return {
    itemCount: rows.length,
    // Falls back to the estimate exactly like every other view: `final_cost ?? 0`
    // silently dropped every rubro that has no final cost yet.
    totalFinal: round2(
      rows.reduce((s, r) => s + Number(r.final_cost ?? r.estimated_budget ?? 0), 0)
    ),
    totalPaid: round2(rows.reduce((s, r) => s + (ledger.paidByItem.get(r.id) ?? 0), 0)),
  };
}

export type ParticipationByGuest = Record<
  string,
  {
    rsvp_status: InvitationStatus;
    number_of_attendees: number;
    max_attendees: number;
    invited: boolean;
  }
>;

type GuestLegacyRsvpFields = {
  invitation_status: InvitationStatus;
  number_of_attendees: number;
  max_attendees: number;
  confirmation_notes: string | null;
};

/**
 * Guests eligible for event seating — same dual-read rules as the guests list
 * (no participation row ⇒ invited to primary/religious only; explicit invited=false excluded).
 */
export function scopeGuestsForEventSeating<
  T extends GuestLegacyRsvpFields & { id: string },
>(
  guests: T[],
  eventId: string,
  isPrimaryEvent: boolean,
  participationByGuest: GuestParticipationMap,
  weddingEvents: WeddingEventRef[],
  participationDetail: ParticipationByGuest
): Array<T & GuestLegacyRsvpFields> {
  const primaryEventId = getPrimaryEventId(weddingEvents);
  const scoped: Array<T & GuestLegacyRsvpFields> = [];

  for (const g of guests) {
    if (!guestInvitedToEvent(g.id, eventId, participationByGuest, primaryEventId)) {
      continue;
    }

    const part = participationDetail[g.id];
    const resolved = resolveParticipationRsvpForAdmin(
      part
        ? {
            invited: part.invited,
            rsvp_status: part.rsvp_status,
            number_of_attendees: part.number_of_attendees,
            max_attendees: part.max_attendees,
            confirmation_notes: null,
            confirmed_at: null,
            declined_at: null,
          }
        : null,
      isPrimaryEvent,
      {
        invitation_status: g.invitation_status,
        number_of_attendees: g.number_of_attendees,
        max_attendees: g.max_attendees,
        confirmation_notes: g.confirmation_notes,
        confirmed_at: null,
        declined_at: null,
      }
    );

    if (!resolved.invited) continue;

    scoped.push({
      ...g,
      invitation_status: resolved.rsvp_status,
      number_of_attendees: resolved.number_of_attendees,
      max_attendees: resolved.max_attendees,
    });
  }

  return scoped;
}

export async function getParticipationMapForEvent(
  weddingEventId: string
): Promise<ParticipationByGuest> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_event_participation")
    .select("guest_id, rsvp_status, number_of_attendees, max_attendees, invited")
    .eq("wedding_event_id", weddingEventId);

  if (error) throw new Error(error.message);

  const map: ParticipationByGuest = {};
  for (const row of data ?? []) {
    map[row.guest_id] = {
      rsvp_status: row.rsvp_status as InvitationStatus,
      number_of_attendees: row.number_of_attendees,
      max_attendees: row.max_attendees,
      invited: row.invited,
    };
  }
  return map;
}

/** Invitados invitados al evento que aún no han confirmado asistencia (RSVP). */
export async function getEventPendingRsvpGuests(
  weddingEventId: string
): Promise<RsvpGuestSummary[]> {
  const supabase = await createClient();
  const rows = await getEventRsvpAdminRows(weddingEventId);
  const pendingIds = rows.filter((r) => r.status === "pending").map((r) => r.id);
  if (pendingIds.length === 0) return [];

  const { data: guests, error } = await supabase
    .from("guests")
    .select("id, name, username, family_group, approval_status")
    .in("id", pendingIds);

  if (error) throw new Error(error.message);

  return (guests ?? [])
    .map((g) => ({
      id: g.id,
      name: g.name,
      username: g.username,
      family_group: g.family_group,
      approval_status: g.approval_status,
      rsvp_status: "pending" as const,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}
