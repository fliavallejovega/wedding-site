import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { formatHubTimelineTime } from "@/lib/guest-hub/hub-orden";
import { resolveSeatingEventId } from "@/lib/wedding-events/resolve-seating-event";

export type GuestHubDayTimelineEvent = {
  id: string;
  title: string;
  timeLabel: string;
  location: string | null;
  description: string | null;
  eventType: string;
  iconKey: string | null;
};

export async function getGuestHubDayTimeline(
  weddingEventId?: string | null
): Promise<GuestHubDayTimelineEvent[]> {
  const eventId = await resolveSeatingEventId(weddingEventId);

  let query = adminClient
    .from("wedding_timeline_events")
    .select("id, title, start_time, location, description, event_type, icon_key, sort_order")
    .order("sort_order", { ascending: true })
    .order("start_time", { ascending: true, nullsFirst: false });

  if (eventId) {
    query = query.or(`wedding_event_id.eq.${eventId},wedding_event_id.is.null`);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    timeLabel: formatHubTimelineTime(row.start_time),
    location: row.location?.trim() || null,
    description: row.description?.trim() || null,
    eventType: row.event_type ?? "other",
    iconKey: row.icon_key ?? null,
  }));
}
