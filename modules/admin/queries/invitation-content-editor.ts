import "server-only";

import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { coerceStylePreset } from "@/lib/theme/presets";
import { mergePart1AndTypeBOverlay } from "@/lib/invitation/merge-wedding-content";
import {
  normalizeInvitationContent,
  type WeddingContentRow,
} from "@/lib/invitation/normalize-invitation-content";
import type { InvitationPhoto } from "@/types/database";
import type { InvitationContent } from "@/modules/invitation/queries";

const CMS_SITE_SETTINGS_KEYS = [
  "couple_names",
  "wedding_date",
  "ceremony_time",
  "music_enabled",
  "invitation_style_preset",
  "primary_color",
  "secondary_color",
  "accent_color",
  "background_color",
  "invitation_font_display",
  "invitation_font_serif",
  "invitation_font_sans",
  "invitation_a_theme_config",
  "invitation_b_theme_config",
] as const;

export type InvitationContentEditorData = {
  content: InvitationContent;
  mergedStringMap: Record<string, string>;
  photos: InvitationPhoto[];
  currentPreset: ReturnType<typeof coerceStylePreset>;
};

export async function loadInvitationContentEditorData(
  mode: "type_a" | "type_b"
): Promise<InvitationContentEditorData | null> {
  const supabase = await createClient();
  const isTypeB = mode === "type_b";
  const typeSlug = isTypeB ? "invitation_type_b" : "invitation_type_a";

  const { data: invType } = await supabase
    .from("invitation_types")
    .select("id, name, slug")
    .eq("slug", typeSlug)
    .single();

  if (!invType) return null;

  const inv = invType as { id: string; name: string; slug: string };

  let typeAId: string | null = null;
  if (isTypeB) {
    const { data: typeA } = await supabase
      .from("invitation_types")
      .select("id")
      .eq("slug", "invitation_type_a")
      .single();
    typeAId = (typeA as { id: string } | null)?.id ?? null;
  }

  const part1TypeId = isTypeB && typeAId ? typeAId : inv.id;
  const photoTypeIdForNormalize = isTypeB && typeAId ? typeAId : inv.id;

  const [part1ContentResult, part2ContentResult, typeBInvResult, settingsResult, photoResult] =
    await Promise.all([
      supabase.from("wedding_content").select("key, value").eq("invitation_type_id", part1TypeId),
      isTypeB
        ? supabase.from("wedding_content").select("key, value").eq("invitation_type_id", inv.id)
        : Promise.resolve({ data: [] as { key: string; value: string | null }[] }),
      supabase.from("invitation_types").select("id").eq("slug", "invitation_type_b").single(),
      supabase.from("site_settings").select("key, value").in("key", [...CMS_SITE_SETTINGS_KEYS]),
      adminClient
        .from("invitation_photos")
        .select("id, url, caption, display_order, memories_section")
        .eq("invitation_type_id", photoTypeIdForNormalize)
        .order("display_order"),
    ]);

  let typeBMusicOverlayForTypeA: WeddingContentRow[] = [];
  if (!isTypeB && typeBInvResult.data?.id) {
    const { data: typeBRows } = await supabase
      .from("wedding_content")
      .select("key, value")
      .eq("invitation_type_id", typeBInvResult.data.id);
    const allow = new Set([
      "reception_audio_url",
      "party_audio_file_url",
      "party_audio_title",
      "party_audio_enabled",
    ]);
    typeBMusicOverlayForTypeA = (typeBRows ?? []).filter((r) =>
      allow.has(r.key)
    ) as WeddingContentRow[];
  }

  const mergedRows = mergePart1AndTypeBOverlay(
    (part1ContentResult.data ?? []) as WeddingContentRow[],
    isTypeB
      ? ((part2ContentResult.data ?? []) as WeddingContentRow[])
      : typeBMusicOverlayForTypeA,
    isTypeB
  );

  const photosData = (photoResult.data ?? []) as InvitationPhoto[];

  const settingsMap = Object.fromEntries(
    (settingsResult.data ?? []).map((r) => [r.key, r.value])
  );
  const currentPreset = coerceStylePreset(settingsMap["invitation_style_preset"]);

  const { content, mergedStringMap } = normalizeInvitationContent(
    mergedRows,
    (settingsResult.data ?? []) as WeddingContentRow[],
    photosData
  );

  return { content, mergedStringMap, photos: photosData, currentPreset };
}
