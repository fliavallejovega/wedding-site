import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { HUB_ORDEN_FORCE_LIVE_KEY, isHubOrdenLive } from "@/lib/guest-hub/hub-orden";
import { readHubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";

export type HubOrdenLiveResult =
  | { activated: true; forced: boolean }
  | { activated: false; reason: string; weddingDate?: string };

export async function readHubOrdenForceLive(): Promise<boolean> {
  const { data } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", HUB_ORDEN_FORCE_LIVE_KEY)
    .maybeSingle();
  return data?.value === "true";
}

export async function setHubOrdenForceLive(enabled: boolean): Promise<void> {
  const { error } = await adminClient.from("site_settings").upsert(
    { key: HUB_ORDEN_FORCE_LIVE_KEY, value: enabled ? "true" : "false" },
    { onConflict: "key" }
  );
  if (error) throw error;
}

async function readCeremonyTimeForCron(): Promise<string> {
  const { data: typeRow } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", "invitation_type_a")
    .maybeSingle();
  if (!typeRow?.id) return "";

  const { data } = await adminClient
    .from("wedding_content")
    .select("value")
    .eq("invitation_type_id", typeRow.id)
    .eq("key", "ceremony_time")
    .maybeSingle();
  return data?.value?.trim() ?? "";
}

export async function activateHubOrdenIfDue(force = false): Promise<HubOrdenLiveResult> {
  const [settingsResult, scheduledTest, ceremonyTime] = await Promise.all([
    adminClient
      .from("site_settings")
      .select("key, value")
      .in("key", ["wedding_date", HUB_ORDEN_FORCE_LIVE_KEY]),
    readHubOrdenScheduledTestState(),
    readCeremonyTimeForCron(),
  ]);

  if (settingsResult.error) throw settingsResult.error;

  const settings = Object.fromEntries((settingsResult.data ?? []).map((r) => [r.key, r.value]));
  const weddingDate = (settings.wedding_date ?? "").slice(0, 10);
  const alreadyForced = settings[HUB_ORDEN_FORCE_LIVE_KEY] === "true";

  if (!weddingDate && !scheduledTest.active) {
    return { activated: false, reason: "no wedding_date" };
  }

  if (alreadyForced && !force) {
    return { activated: true, forced: true };
  }

  if (force) {
    await setHubOrdenForceLive(true);
    return { activated: true, forced: true };
  }

  if (scheduledTest.active && scheduledTest.scheduledAt) {
    const targetMs = Date.parse(scheduledTest.scheduledAt);
    if (Number.isFinite(targetMs) && Date.now() >= targetMs) {
      await setHubOrdenForceLive(true);
      return { activated: true, forced: false };
    }
    if (Number.isFinite(targetMs)) {
      return { activated: false, reason: "scheduled_test_pending", weddingDate };
    }
  }

  if (!isHubOrdenLive(weddingDate, ceremonyTime, false)) {
    return { activated: false, reason: "countdown_not_finished", weddingDate };
  }

  await setHubOrdenForceLive(true);
  return { activated: true, forced: false };
}
