import "server-only";

import { adminClient } from "@/lib/supabase/admin";

/**
 * Public URL for the invitation hero (cover image or first gallery photo).
 */
export async function getInvitationHeroImageUrl(): Promise<string | null> {
  const { data: invType } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", "invitation_type_a")
    .maybeSingle();

  if (!invType) return null;

  const [{ data: coverRow }, { data: photos }] = await Promise.all([
    adminClient
      .from("wedding_content")
      .select("value")
      .eq("invitation_type_id", invType.id)
      .eq("key", "cover_image_url")
      .maybeSingle(),
    adminClient
      .from("invitation_photos")
      .select("url")
      .eq("invitation_type_id", invType.id)
      .order("display_order")
      .limit(1),
  ]);

  const url = coverRow?.value?.trim() || photos?.[0]?.url?.trim();
  return url || null;
}
