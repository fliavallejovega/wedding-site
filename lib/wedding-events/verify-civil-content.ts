import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import type { InvitationContent } from "@/modules/invitation/queries";
import { auditEventInvitationContent } from "@/lib/wedding-events/audit-event-content";

export type CivilContentCheck = {
  ok: boolean;
  missing: string[];
  civilEventId: string | null;
};

/** Auditoría server-side del CMS Civil (para deploy / admin). */
export async function verifyCivilEventContent(): Promise<CivilContentCheck> {
  const { data: civil } = await adminClient
    .from("wedding_events")
    .select("id")
    .eq("slug", "civil")
    .eq("is_active", true)
    .maybeSingle();

  if (!civil?.id) {
    return { ok: false, missing: ["evento civil no encontrado"], civilEventId: null };
  }

  const { data: rows } = await adminClient
    .from("wedding_event_content")
    .select("key, value")
    .eq("wedding_event_id", civil.id);

  const map = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value ?? ""]));
  let gxSchedule: InvitationContent["gx_schedule"] = [];
  if (map.gx_schedule_json?.trim()) {
    try {
      const parsed = JSON.parse(map.gx_schedule_json) as unknown;
      if (Array.isArray(parsed)) {
        gxSchedule = parsed as InvitationContent["gx_schedule"];
      }
    } catch {
      /* ignore */
    }
  }

  const audit = auditEventInvitationContent({
    wedding_date: map.wedding_date ?? "",
    ceremony_time: map.ceremony_time ?? "",
    venue_name: map.venue_name ?? "",
    itinerary: map.itinerary ?? "",
    guest_experience_enabled: map.guest_experience_enabled === "true",
    gx_schedule: gxSchedule,
  } as InvitationContent);
  return { ...audit, civilEventId: civil.id };
}
