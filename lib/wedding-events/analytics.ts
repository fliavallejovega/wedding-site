/**
 * Per-event analytics (gap #8). Engagement events (visit / clicks / share) are
 * recorded in event_analytics; RSVP outcomes (confirmed / declined / attendees)
 * are DERIVED from guest_event_participation and not duplicated here, except the
 * discrete `rsvp_sent` action.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const ANALYTICS_KINDS = [
  "visit",
  "rsvp_sent",
  "location_click",
  "whatsapp_click",
  "share",
] as const;

export type AnalyticsKind = (typeof ANALYTICS_KINDS)[number];

export function isAnalyticsKind(value: unknown): value is AnalyticsKind {
  return typeof value === "string" && (ANALYTICS_KINDS as readonly string[]).includes(value);
}

type Client = SupabaseClient<Database>;

export interface EventEngagementKpis {
  visits: number;
  rsvpSent: number;
  locationClicks: number;
  whatsappClicks: number;
  shares: number;
}

const EMPTY: EventEngagementKpis = {
  visits: 0,
  rsvpSent: 0,
  locationClicks: 0,
  whatsappClicks: 0,
  shares: 0,
};

/**
 * Engagement counts per kind for one event. Resilient to a missing table
 * (returns zeros if the analytics migration has not been applied yet).
 */
export async function getEventEngagementKpis(
  supabase: Client,
  weddingEventId: string
): Promise<EventEngagementKpis> {
  const { data, error } = await supabase
    .from("event_analytics")
    .select("kind")
    .eq("wedding_event_id", weddingEventId);

  if (error || !data) return { ...EMPTY };

  const counts = { ...EMPTY };
  for (const row of data) {
    switch (row.kind) {
      case "visit":
        counts.visits++;
        break;
      case "rsvp_sent":
        counts.rsvpSent++;
        break;
      case "location_click":
        counts.locationClicks++;
        break;
      case "whatsapp_click":
        counts.whatsappClicks++;
        break;
      case "share":
        counts.shares++;
        break;
    }
  }
  return counts;
}
