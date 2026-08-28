import { createClient } from "@/lib/supabase/server";
import type { WeddingTimelineEvent, WeddingMusicTrack } from "@/types/database";

export interface TimelineEventWithRelations extends WeddingTimelineEvent {
  vendor: { name: string } | null;
  music_track: WeddingMusicTrack | null;
}

export async function getTimelineEvents(weddingEventId?: string | null): Promise<TimelineEventWithRelations[]> {
  const supabase = await createClient();
  let q = supabase
    .from("wedding_timeline_events")
    .select(`*, vendor:wedding_vendors(name), music_track:wedding_music_tracks(*)`)
    .order("sort_order")
    .order("start_time", { nullsFirst: false });

  if (weddingEventId) {
    q = q.eq("wedding_event_id", weddingEventId);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as TimelineEventWithRelations[];
}

export async function getMusicTracks(): Promise<WeddingMusicTrack[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_music_tracks")
    .select("*")
    .order("title");
  if (error) throw error;
  return (data ?? []) as WeddingMusicTrack[];
}

export async function getTimelineStats(events: WeddingTimelineEvent[]) {
  return {
    total: events.length,
    critical: events.filter((e) => e.is_critical).length,
    withoutResponsible: events.filter((e) => !e.responsible_person).length,
    withoutMusic: events.filter((e) => e.requires_music && !e.music_track_id).length,
    withoutLocation: events.filter((e) => !e.location).length,
  };
}
