import "server-only";

import { getInvitationHeroImageUrl } from "@/lib/invitation/hero-image-url";
import { adminClient } from "@/lib/supabase/admin";
import { WHATSAPP_IMAGE_SETTING_KEY } from "@/lib/wasender/invitation-template-settings";

export async function getWhatsAppInvitationImagePreset(): Promise<string> {
  const { data } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", WHATSAPP_IMAGE_SETTING_KEY)
    .maybeSingle();

  return data?.value?.trim() ?? "";
}

/** Imagen del mensaje de WhatsApp: preset del admin o portada de la invitación. */
export async function getWhatsAppInvitationImageUrl(): Promise<string | null> {
  const preset = await getWhatsAppInvitationImagePreset();
  if (preset) return preset;
  return getInvitationHeroImageUrl();
}
