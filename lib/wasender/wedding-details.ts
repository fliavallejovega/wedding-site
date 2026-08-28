import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { WHATSAPP_WEDDING_TIME_SETTING_KEY } from "@/lib/wasender/invitation-template-settings";

async function getCeremonyTimeFallback(): Promise<string> {
  const { data: invType } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", "invitation_type_a")
    .maybeSingle();

  if (invType?.id) {
    const { data: row } = await adminClient
      .from("wedding_content")
      .select("value")
      .eq("invitation_type_id", invType.id)
      .eq("key", "ceremony_time")
      .maybeSingle();

    const fromContent = row?.value?.trim();
    if (fromContent) return fromContent;
  }

  const { data: ev } = await adminClient
    .from("wedding_events")
    .select("event_time")
    .eq("is_primary", true)
    .maybeSingle();

  return ev?.event_time?.trim() ?? "";
}

async function getEventDateTime(
  eventSlug: string
): Promise<{ event_date: string; event_time: string }> {
  const { data } = await adminClient
    .from("wedding_events")
    .select("event_date, event_time")
    .eq("slug", eventSlug)
    .maybeSingle();

  return {
    event_date: data?.event_date?.trim() ?? "",
    event_time: data?.event_time?.trim() ?? "",
  };
}

/**
 * `eventSlug` targets a specific ceremony (e.g. "civil") when the wedding has
 * more than one event — each has its own date/time in `wedding_events`. Omit
 * it for the global/primary-event behavior used outside per-event sends.
 */
export async function getWhatsAppWeddingDetails(eventSlug?: string): Promise<{
  couple_names: string;
  wedding_date: string;
  wedding_time: string;
}> {
  const { data } = await adminClient
    .from("site_settings")
    .select("key, value")
    .in("key", ["couple_names", "wedding_date", WHATSAPP_WEDDING_TIME_SETTING_KEY]);

  const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const presetTime = map[WHATSAPP_WEDDING_TIME_SETTING_KEY]?.trim() ?? "";

  const eventDateTime = eventSlug ? await getEventDateTime(eventSlug) : null;

  const wedding_date = eventDateTime?.event_date || map["wedding_date"] || "";
  const wedding_time =
    eventDateTime?.event_time || presetTime || (await getCeremonyTimeFallback());

  return {
    couple_names: map["couple_names"] ?? "Los novios",
    wedding_date,
    wedding_time,
  };
}
