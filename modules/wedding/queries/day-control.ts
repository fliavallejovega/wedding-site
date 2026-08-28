import { createClient } from "@/lib/supabase/server";
import type { WeddingDayEventStatus } from "@/types/database";
import type { TimelineEventWithRelations } from "./timeline";

export interface DayControlRow extends TimelineEventWithRelations {
  day_status: WeddingDayEventStatus | null;
}

export async function getDayControlData(weddingEventId?: string | null): Promise<DayControlRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("wedding_timeline_events")
    .select(`
      *,
      vendor:wedding_vendors(name),
      music_track:wedding_music_tracks(*),
      day_status:wedding_day_event_status(*)
    `)
    .order("sort_order")
    .order("start_time", { nullsFirst: false });

  if (weddingEventId) {
    q = q.eq("wedding_event_id", weddingEventId);
  }

  const { data, error } = await q;
  if (error) throw error;

  return (data ?? []).map((row: unknown) => {
    const r = row as Record<string, unknown>;
    const ds = r.day_status;
    return {
      ...r,
      day_status: Array.isArray(ds) ? (ds[0] ?? null) : (ds ?? null),
    } as DayControlRow;
  });
}
