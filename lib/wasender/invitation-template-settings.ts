import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import {
  LEGACY_WHATSAPP_INVITATION_TEMPLATE,
  WHATSAPP_INVITATION_TEMPLATE,
} from "@/lib/wasender/invitation-message";

export const WHATSAPP_TEMPLATE_SETTING_KEY = "whatsapp_invitation_template";
export const WHATSAPP_WEDDING_TIME_SETTING_KEY = "whatsapp_wedding_time";
export const WHATSAPP_IMAGE_SETTING_KEY = "whatsapp_invitation_image_url";

export async function getWhatsAppInvitationTemplate(): Promise<string> {
  const { data } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", WHATSAPP_TEMPLATE_SETTING_KEY)
    .maybeSingle();

  const custom = data?.value?.trim();
  if (!custom) return WHATSAPP_INVITATION_TEMPLATE;

  if (custom === LEGACY_WHATSAPP_INVITATION_TEMPLATE.trim()) {
    await adminClient.from("site_settings").upsert(
      { key: WHATSAPP_TEMPLATE_SETTING_KEY, value: WHATSAPP_INVITATION_TEMPLATE },
      { onConflict: "key" }
    );
    return WHATSAPP_INVITATION_TEMPLATE;
  }

  return custom;
}
