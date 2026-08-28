import "server-only";

import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";

export const PARTY_MODE_SETTING_KEY = "party_mode_enabled";

export type PartyModeSettings = {
  enabled: boolean;
  accentColor: string;
};

const DEFAULT_ACCENT = "#c9a96e";

export const getPartyModeSettings = cache(async function getPartyModeSettings(): Promise<PartyModeSettings> {
  const { data } = await adminClient
    .from("site_settings")
    .select("key, value")
    .in("key", [PARTY_MODE_SETTING_KEY, "accent_color"]);

  const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return {
    enabled: map[PARTY_MODE_SETTING_KEY] === "true",
    accentColor: map.accent_color?.trim() || DEFAULT_ACCENT,
  };
});

export const isPartyModeEnabled = cache(async (): Promise<boolean> => {
  const settings = await getPartyModeSettings();
  return settings.enabled;
});
