import { adminClient } from "@/lib/supabase/admin";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { isMissingColumnError } from "@/modules/admin/queries/list-guests";
import type { InvitationStatus } from "@/types/database";
import type { FamilyGroupRsvp, FamilyGroupSummary, FamilyMemberRsvp } from "@/lib/family-groups/types";

export async function getFamilyGroupForGuest(
  guestId: string
): Promise<FamilyGroupRsvp | null> {
  const supabase = adminClient;

  const { data: guest, error: guestError } = await adminClient
    .from("guests")
    .select("id, family_group_id, is_family_primary")
    .eq("id", guestId)
    .eq("active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (guestError && isMissingColumnError(guestError.message)) return null;
  if (!guest?.family_group_id) return null;

  const { data: group, error: groupError } = await supabase
    .from("family_groups")
    .select("id, name")
    .eq("id", guest.family_group_id)
    .single();

  if (groupError || !group) return null;

  const { data: members, error: membersError } = await supabase
    .from("guests")
    .select(
      "id, name, is_family_primary, invitation_status, is_vegetarian, created_at"
    )
    .eq("family_group_id", guest.family_group_id)
    .eq("active", true)
    .is("deleted_at", null)
    .order("is_family_primary", { ascending: false })
    .order("created_at", { ascending: true });

  if (membersError && isMissingColumnError(membersError.message)) return null;
  if (!members || members.length <= 1) return null;

  const memberIds = members.map((m) => m.id);
  let eventRows: Array<{
    guest_id: string;
    wedding_event_id: string;
    invited: boolean;
    rsvp_status: InvitationStatus;
    is_vegetarian: boolean | null;
    wedding_events: { id: string; name: string; slug: string; sort_order: number } | null;
  }> = [];

  if (isMultiEventWeddingEnabled()) {
    const { data: parts } = await supabase
      .from("guest_event_participation")
      .select(
        "guest_id, wedding_event_id, invited, rsvp_status, is_vegetarian, wedding_events(id, name, slug, sort_order)"
      )
      .in("guest_id", memberIds);

    eventRows = (parts ?? []) as typeof eventRows;
  } else {
    const primary = await getPrimaryEvent();
    if (primary) {
      for (const m of members) {
        eventRows.push({
          guest_id: m.id,
          wedding_event_id: primary.id,
          invited: true,
          rsvp_status: (m.invitation_status ?? "pending") as InvitationStatus,
          is_vegetarian: m.is_vegetarian,
          wedding_events: {
            id: primary.id,
            name: primary.name,
            slug: primary.slug,
            sort_order: primary.sort_order,
          },
        });
      }
    }
  }

  const eventsByMember = new Map<string, FamilyMemberRsvp["eventAccess"]>();
  for (const row of eventRows) {
    const ev = row.wedding_events;
    if (!ev) continue;
    const list = eventsByMember.get(row.guest_id) ?? [];
    list.push({
      weddingEventId: ev.id,
      eventName: ev.name,
      eventSlug: ev.slug,
      invited: row.invited,
      rsvpStatus: (row.rsvp_status ?? "pending") as InvitationStatus,
      isVegetarian: row.is_vegetarian,
    });
    eventsByMember.set(row.guest_id, list);
  }

  for (const [, list] of eventsByMember) {
    list.sort((a, b) => a.eventName.localeCompare(b.eventName));
  }

  const memberRsvps: FamilyMemberRsvp[] = members.map((m) => ({
    id: m.id,
    name: m.name,
    isPrimary: m.is_family_primary,
    invitationStatus: (m.invitation_status ?? "pending") as InvitationStatus,
    isVegetarian: m.is_vegetarian,
    eventAccess: eventsByMember.get(m.id) ?? [],
  }));

  const primaryMember = members.find((m) => m.is_family_primary);
  const isPrimaryViewer = primaryMember?.id === guestId || guest.is_family_primary;

  return {
    id: group.id,
    name: group.name,
    isPrimaryViewer,
    members: memberRsvps,
  };
}

export async function getFamilyGroupSummaries(): Promise<FamilyGroupSummary[]> {
  const { data: groups, error: groupsError } = await adminClient
    .from("family_groups")
    .select("id, name")
    .order("name");

  if (groupsError || !groups?.length) return [];

  const { data: members } = await adminClient
    .from("guests")
    .select("id, name, family_group_id, is_family_primary, invitation_status, is_vegetarian")
    .in(
      "family_group_id",
      groups.map((g) => g.id)
    )
    .eq("active", true)
    .is("deleted_at", null);

  const byGroup = new Map<string, typeof members>();
  for (const m of members ?? []) {
    if (!m.family_group_id) continue;
    const list = byGroup.get(m.family_group_id) ?? [];
    list.push(m);
    byGroup.set(m.family_group_id, list);
  }

  return groups.map((g) => {
    const list = byGroup.get(g.id) ?? [];
    const primary = list.find((m) => m.is_family_primary) ?? list[0] ?? null;
    const confirmed = list.filter((m) => m.invitation_status === "confirmed");
    const vegetarians = confirmed.filter((m) => m.is_vegetarian === true);
    return {
      id: g.id,
      name: g.name,
      memberCount: list.length,
      confirmedCount: confirmed.length,
      vegetarianCount: vegetarians.length,
      primaryGuestId: primary?.id ?? null,
      primaryGuestName: primary?.name ?? null,
    };
  });
}
