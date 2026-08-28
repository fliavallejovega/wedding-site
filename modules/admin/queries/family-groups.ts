import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { guestInvitedToEvent } from "@/lib/wedding-events/guest-invited";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import type { InvitationStatus } from "@/types/database";

export type MemberEventRsvp = {
  eventId: string;
  eventName: string;
  eventSlug: string;
  invited: boolean;
  rsvpStatus: InvitationStatus;
};

export type AdminFamilyGroupMember = {
  id: string;
  name: string;
  is_family_primary: boolean;
  invitation_status: string;
  username: string | null;
  email: string | null;
  phone: string | null;
  eventRsvp: MemberEventRsvp[];
};

export type AdminFamilyGroup = {
  id: string;
  name: string;
  created_at: string;
  members: AdminFamilyGroupMember[];
};

export type UngroupedGuest = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  invitation_status: string;
  username: string | null;
  eventRsvp: MemberEventRsvp[];
};

export type WeddingEventOption = {
  id: string;
  name: string;
  slug: string;
  is_primary: boolean;
};

export type FamilyGroupsAdminData = {
  groups: AdminFamilyGroup[];
  ungrouped: UngroupedGuest[];
  events: WeddingEventOption[];
};

export type FamilyGroupPickerOption = {
  id: string;
  name: string;
  members: {
    id: string;
    name: string;
    is_family_primary: boolean;
    invitation_status: string;
  }[];
};

export async function listFamilyGroupsForPicker(): Promise<FamilyGroupPickerOption[]> {
  const [groupsRes, membersRes] = await Promise.all([
    adminClient.from("family_groups").select("id, name").order("name"),
    adminClient
      .from("guests")
      .select("id, name, is_family_primary, invitation_status, family_group_id")
      .not("family_group_id", "is", null)
      .is("deleted_at", null)
      .order("is_family_primary", { ascending: false })
      .order("name"),
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (membersRes.error) throw membersRes.error;

  const membersByGroup = new Map<string, FamilyGroupPickerOption["members"]>();
  for (const m of membersRes.data ?? []) {
    if (!m.family_group_id) continue;
    const list = membersByGroup.get(m.family_group_id) ?? [];
    list.push({
      id: m.id,
      name: m.name,
      is_family_primary: m.is_family_primary ?? false,
      invitation_status: m.invitation_status ?? "pending",
    });
    membersByGroup.set(m.family_group_id, list);
  }

  return (groupsRes.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    members: membersByGroup.get(g.id) ?? [],
  }));
}

export async function fetchFamilyGroupsAdmin(): Promise<FamilyGroupsAdminData> {
  // Always load events in the admin — the feature flag only gates the guest experience
  const [groupsRes, membersRes, ungroupedRes, allEvents] = await Promise.all([
    adminClient
      .from("family_groups")
      .select("id, name, created_at")
      .order("name"),
    adminClient
      .from("guests")
      .select("id, name, is_family_primary, invitation_status, username, email, phone, family_group_id")
      .not("family_group_id", "is", null)
      .is("deleted_at", null)
      .order("is_family_primary", { ascending: false })
      .order("name"),
    adminClient
      .from("guests")
      .select("id, name, email, phone, invitation_status, username")
      .is("family_group_id", null)
      .is("deleted_at", null)
      .order("name"),
    getWeddingEventsAdmin(),
  ]);

  const activeEvents = allEvents.filter((e) => e.is_active);
  const eventOptions: WeddingEventOption[] = activeEvents.map((e) => ({
    id: e.id,
    name: e.name,
    slug: e.slug,
    is_primary: e.is_primary,
  }));

  const primaryEventId = activeEvents.find((e) => e.is_primary)?.id ?? activeEvents[0]?.id ?? null;

  // Per-event RSVP: always query when events exist
  const rsvpByGuest = new Map<string, Map<string, MemberEventRsvp>>();

  if (activeEvents.length > 0) {
    const eventIds = activeEvents.map((e) => e.id);

    const { data: parts } = await adminClient
      .from("guest_event_participation")
      .select("guest_id, wedding_event_id, invited, rsvp_status")
      .in("wedding_event_id", eventIds);

    const participationByGuest: Record<
      string,
      Record<string, { invited: boolean }>
    > = {};
    const rsvpStatusByGuestEvent = new Map<string, InvitationStatus>();

    for (const p of parts ?? []) {
      if (!participationByGuest[p.guest_id]) {
        participationByGuest[p.guest_id] = {};
      }
      participationByGuest[p.guest_id][p.wedding_event_id] = {
        invited: Boolean(p.invited),
      };
      rsvpStatusByGuestEvent.set(
        `${p.guest_id}::${p.wedding_event_id}`,
        (p.rsvp_status ?? "pending") as InvitationStatus
      );
    }

    const allGuestIds = [
      ...(membersRes.data ?? []).map((g) => g.id),
      ...(ungroupedRes.data ?? []).map((g) => g.id),
    ];

    for (const guestId of allGuestIds) {
      const eventMap = new Map<string, MemberEventRsvp>();
      for (const ev of activeEvents) {
        const invited = guestInvitedToEvent(
          guestId,
          ev.id,
          participationByGuest,
          primaryEventId
        );
        if (!invited) continue;
        eventMap.set(ev.id, {
          eventId: ev.id,
          eventName: ev.name,
          eventSlug: ev.slug,
          invited: true,
          rsvpStatus:
            rsvpStatusByGuestEvent.get(`${guestId}::${ev.id}`) ?? "pending",
        });
      }
      rsvpByGuest.set(guestId, eventMap);
    }
  }

  const membersByGroup = new Map<string, AdminFamilyGroupMember[]>();
  for (const m of membersRes.data ?? []) {
    if (!m.family_group_id) continue;
    const list = membersByGroup.get(m.family_group_id) ?? [];
    list.push({
      id: m.id,
      name: m.name,
      is_family_primary: m.is_family_primary ?? false,
      invitation_status: m.invitation_status ?? "pending",
      username: m.username ?? null,
      email: m.email ?? null,
      phone: m.phone ?? null,
      eventRsvp: [...(rsvpByGuest.get(m.id)?.values() ?? [])],
    });
    membersByGroup.set(m.family_group_id, list);
  }

  const groups: AdminFamilyGroup[] = (groupsRes.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    created_at: g.created_at,
    members: membersByGroup.get(g.id) ?? [],
  }));

  const ungrouped: UngroupedGuest[] = (ungroupedRes.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    email: g.email ?? null,
    phone: g.phone ?? null,
    invitation_status: g.invitation_status ?? "pending",
    username: g.username ?? null,
    eventRsvp: [...(rsvpByGuest.get(g.id)?.values() ?? [])],
  }));

  return { groups, ungrouped, events: eventOptions };
}
