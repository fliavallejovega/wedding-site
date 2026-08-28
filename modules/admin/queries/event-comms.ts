import "server-only";

import { formatCrDateTime } from "@/lib/admin/format-cr-datetime";
import { adminClient } from "@/lib/supabase/admin";
import { getEventBySlug, getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import {
  getPrimaryEventId,
  guestInvitedToEvent,
  listGuestsForEvent,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "@/lib/wedding-events/guest-invited";
import type { GuestSide } from "@/types/database";

export type EventCommsGuestRow = {
  id: string;
  name: string;
  phone: string | null;
  side: GuestSide | null;
  approval_status: string;
  whatsapp_sent_at: string | null;
  /** Pre-formatted on the server to avoid hydration mismatch in the client table. */
  whatsapp_sent_label: string | null;
  username: string | null;
  /** Invitado solo a este evento (no a otros activos, p. ej. civil + religiosa). */
  exclusiveToEvent: boolean;
};

export type EventCommsStats = {
  eventId: string;
  eventName: string;
  eventSlug: string;
  totalInvited: number;
  pendingApproval: number;
  approved: number;
  rejected: number;
  withPhone: number;
  eligibleWhatsApp: number;
  whatsappSent: number;
  whatsappPending: number;
  noPhoneApproved: number;
  approvalPercent: number;
  whatsappPercent: number;
};

export type EventCommsData = {
  stats: EventCommsStats;
  guests: EventCommsGuestRow[];
  defaultSessionConfigured: boolean;
  /** Hay más de un evento activo (civil + religiosa, etc.). */
  hasMultipleEvents: boolean;
};

function buildParticipationMap(
  parts: { guest_id: string; wedding_event_id: string; invited: boolean }[]
): GuestParticipationMap {
  const map: GuestParticipationMap = {};
  for (const p of parts) {
    if (!map[p.guest_id]) map[p.guest_id] = {};
    map[p.guest_id][p.wedding_event_id] = { invited: Boolean(p.invited) };
  }
  return map;
}

function isWhatsAppEligible(guest: {
  approval_status: string;
  phone: string | null;
  username: string | null;
  whatsapp_sent_at: string | null;
}): boolean {
  return (
    guest.approval_status === "approved" &&
    Boolean(guest.phone?.trim()) &&
    Boolean(guest.username) &&
    !guest.whatsapp_sent_at
  );
}

function guestExclusiveToEvent(
  guestId: string,
  eventId: string,
  weddingEvents: WeddingEventRef[],
  participation: GuestParticipationMap
): boolean {
  if (!guestInvitedToEvent(guestId, eventId, participation, getPrimaryEventId(weddingEvents))) {
    return false;
  }
  const primaryEventId = getPrimaryEventId(weddingEvents);
  return weddingEvents.every(
    (ev) =>
      ev.id === eventId ||
      !guestInvitedToEvent(guestId, ev.id, participation, primaryEventId)
  );
}

function pct(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100);
}

export async function getEventCommsData(eventSlug: string): Promise<EventCommsData | null> {
  const event = await getEventBySlug(eventSlug);
  if (!event) return null;

  const activeEvents: WeddingEventRef[] = (await getWeddingEventsAdmin())
    .filter((e) => e.is_active)
    .map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      is_primary: e.is_primary,
    }));
  const eventIds = activeEvents.map((e) => e.id);

  const [guestsResult, partsResult, sessionResult] = await Promise.all([
    adminClient
      .from("guests")
      .select("id, name, phone, side, approval_status, whatsapp_sent_at, username")
      .is("deleted_at", null)
      .order("name", { ascending: true }),
    eventIds.length > 0
      ? adminClient
          .from("guest_event_participation")
          .select("guest_id, wedding_event_id, invited")
          .in("wedding_event_id", eventIds)
      : Promise.resolve({ data: [], error: null }),
    adminClient
      .from("whatsapp_sessions_config")
      .select("id")
      .eq("is_default", true)
      .maybeSingle(),
  ]);

  if (guestsResult.error) throw guestsResult.error;

  const participation = buildParticipationMap(partsResult.data ?? []);
  const invitedGuests = listGuestsForEvent(
    guestsResult.data ?? [],
    event.id,
    activeEvents,
    participation
  );

  const guestsWithMeta: EventCommsGuestRow[] = invitedGuests.map((g) => ({
    ...g,
    exclusiveToEvent: guestExclusiveToEvent(g.id, event.id, activeEvents, participation),
    whatsapp_sent_label: formatCrDateTime(g.whatsapp_sent_at),
  }));
  const pendingApproval = guestsWithMeta.filter((g) => g.approval_status === "pending").length;
  const approved = guestsWithMeta.filter((g) => g.approval_status === "approved").length;
  const rejected = guestsWithMeta.filter((g) => g.approval_status === "rejected").length;
  const withPhone = guestsWithMeta.filter((g) => Boolean(g.phone?.trim())).length;
  const eligibleWhatsApp = guestsWithMeta.filter(
    (g) =>
      g.approval_status === "approved" && Boolean(g.phone?.trim()) && Boolean(g.username)
  ).length;
  const whatsappSent = guestsWithMeta.filter((g) => Boolean(g.whatsapp_sent_at)).length;
  const whatsappPending = guestsWithMeta.filter((g) => isWhatsAppEligible(g)).length;
  const noPhoneApproved = guestsWithMeta.filter(
    (g) => g.approval_status === "approved" && !g.phone?.trim()
  ).length;

  const stats: EventCommsStats = {
    eventId: event.id,
    eventName: event.name,
    eventSlug: event.slug,
    totalInvited: guestsWithMeta.length,
    pendingApproval,
    approved,
    rejected,
    withPhone,
    eligibleWhatsApp,
    whatsappSent,
    whatsappPending,
    noPhoneApproved,
    approvalPercent: pct(approved, guestsWithMeta.length),
    whatsappPercent: pct(whatsappSent, eligibleWhatsApp),
  };

  return {
    stats,
    guests: guestsWithMeta,
    defaultSessionConfigured: Boolean(sessionResult.data),
    hasMultipleEvents: activeEvents.length > 1,
  };
}

export async function getPendingApprovalIdsForEvent(eventSlug: string): Promise<string[]> {
  const data = await getEventCommsData(eventSlug);
  if (!data) return [];
  return data.guests.filter((g) => g.approval_status === "pending").map((g) => g.id);
}

export async function getWhatsAppBroadcastTargetsForEvent(
  eventSlug: string,
  onlyUnsent = true
): Promise<string[]> {
  const data = await getEventCommsData(eventSlug);
  if (!data) return [];
  return data.guests
    .filter((g) => {
      if (g.approval_status !== "approved" || !g.phone?.trim() || !g.username) return false;
      if (onlyUnsent && g.whatsapp_sent_at) return false;
      return true;
    })
    .map((g) => g.id);
}
