import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { setHubOrdenForceLive } from "@/lib/guest-hub/hub-orden-live";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";

const WEDDING_TZ = "America/Panama";

export const HUB_ORDEN_TEST_ACTIVE_KEY = "hub_orden_test_active";
export const HUB_ORDEN_TEST_SCHEDULED_AT_KEY = "hub_orden_test_scheduled_at";
export const HUB_ORDEN_TEST_BACKUP_WEDDING_DATE_KEY = "hub_orden_test_backup_wedding_date";
export const HUB_ORDEN_TEST_BACKUP_CEREMONY_TIME_KEY = "hub_orden_test_backup_ceremony_time";
export const HUB_ORDEN_TEST_BACKUP_EVENT_ID_KEY = "hub_orden_test_backup_event_id";
export const HUB_ORDEN_TEST_BACKUP_EVENT_DATE_KEY = "hub_orden_test_backup_event_date";
export const HUB_ORDEN_TEST_BACKUP_EVENT_TIME_KEY = "hub_orden_test_backup_event_time";

export type HubOrdenScheduledTestState = {
  active: boolean;
  scheduledAt: string | null;
  backupWeddingDate: string | null;
  backupCeremonyTime: string | null;
  backupEventId: string | null;
  backupEventDate: string | null;
  backupEventTime: string | null;
};

function formatPanamaDateTimeFromMs(ms: number): { wedding_date: string; ceremony_time: string } {
  const d = new Date(ms);
  const wedding_date = d.toLocaleDateString("en-CA", { timeZone: WEDDING_TZ });
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: WEDDING_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "12";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return { wedding_date, ceremony_time: `${hour}:${minute}` };
}

async function readSiteSetting(key: string): Promise<string> {
  const { data } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  return data?.value ?? "";
}

async function upsertSiteSettings(rows: Record<string, string>): Promise<void> {
  const entries = Object.entries(rows);
  if (entries.length === 0) return;
  const { error } = await adminClient.from("site_settings").upsert(
    entries.map(([key, value]) => ({ key, value })),
    { onConflict: "key" }
  );
  if (error) throw error;
}

async function deleteSiteSettings(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const { error } = await adminClient.from("site_settings").delete().in("key", keys);
  if (error) throw error;
}

async function getTypeAInvitationId(): Promise<string | null> {
  const { data } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", "invitation_type_a")
    .maybeSingle();
  return data?.id ?? null;
}

async function readCeremonyTime(): Promise<string> {
  const typeId = await getTypeAInvitationId();
  if (!typeId) return "";
  const { data } = await adminClient
    .from("wedding_content")
    .select("value")
    .eq("invitation_type_id", typeId)
    .eq("key", "ceremony_time")
    .maybeSingle();
  return data?.value?.trim() ?? "";
}

async function setCeremonyTime(value: string): Promise<void> {
  const typeId = await getTypeAInvitationId();
  if (!typeId) throw new Error("No se encontró el tipo de invitación A.");
  const { error } = await adminClient.from("wedding_content").upsert(
    { invitation_type_id: typeId, key: "ceremony_time", value },
    { onConflict: "invitation_type_id,key" }
  );
  if (error) throw error;
}

export async function readHubOrdenScheduledTestState(): Promise<HubOrdenScheduledTestState> {
  const { data, error } = await adminClient
    .from("site_settings")
    .select("key, value")
    .in("key", [
      HUB_ORDEN_TEST_ACTIVE_KEY,
      HUB_ORDEN_TEST_SCHEDULED_AT_KEY,
      HUB_ORDEN_TEST_BACKUP_WEDDING_DATE_KEY,
      HUB_ORDEN_TEST_BACKUP_CEREMONY_TIME_KEY,
      HUB_ORDEN_TEST_BACKUP_EVENT_ID_KEY,
      HUB_ORDEN_TEST_BACKUP_EVENT_DATE_KEY,
      HUB_ORDEN_TEST_BACKUP_EVENT_TIME_KEY,
    ]);
  if (error) throw error;

  const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return {
    active: map[HUB_ORDEN_TEST_ACTIVE_KEY] === "true",
    scheduledAt: map[HUB_ORDEN_TEST_SCHEDULED_AT_KEY] ?? null,
    backupWeddingDate: map[HUB_ORDEN_TEST_BACKUP_WEDDING_DATE_KEY] ?? null,
    backupCeremonyTime: map[HUB_ORDEN_TEST_BACKUP_CEREMONY_TIME_KEY] ?? null,
    backupEventId: map[HUB_ORDEN_TEST_BACKUP_EVENT_ID_KEY] ?? null,
    backupEventDate: map[HUB_ORDEN_TEST_BACKUP_EVENT_DATE_KEY] ?? null,
    backupEventTime: map[HUB_ORDEN_TEST_BACKUP_EVENT_TIME_KEY] ?? null,
  };
}

export async function scheduleHubOrdenAutoTest(
  minutes: number
): Promise<{ scheduledAt: string; wedding_date: string; ceremony_time: string }> {
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60) {
    throw new Error("Elige entre 1 y 60 minutos.");
  }

  const existing = await readHubOrdenScheduledTestState();
  const primaryEvent = await getPrimaryEvent();

  if (!existing.active) {
    const weddingDate = await readSiteSetting("wedding_date");
    const ceremonyTime = await readCeremonyTime();
    const backupRows: Record<string, string> = {
      [HUB_ORDEN_TEST_BACKUP_WEDDING_DATE_KEY]: weddingDate,
      [HUB_ORDEN_TEST_BACKUP_CEREMONY_TIME_KEY]: ceremonyTime,
    };
    if (primaryEvent) {
      backupRows[HUB_ORDEN_TEST_BACKUP_EVENT_ID_KEY] = primaryEvent.id;
      backupRows[HUB_ORDEN_TEST_BACKUP_EVENT_DATE_KEY] = primaryEvent.event_date ?? "";
      backupRows[HUB_ORDEN_TEST_BACKUP_EVENT_TIME_KEY] = primaryEvent.event_time ?? "";
    }
    await upsertSiteSettings(backupRows);
  }

  const targetMs = Date.now() + minutes * 60 * 1000;
  const scheduledAt = new Date(targetMs).toISOString();
  const { wedding_date, ceremony_time } = formatPanamaDateTimeFromMs(targetMs);

  await upsertSiteSettings({ wedding_date });
  await setCeremonyTime(ceremony_time);

  if (primaryEvent) {
    const { error } = await adminClient
      .from("wedding_events")
      .update({
        event_date: wedding_date,
        event_time: ceremony_time,
        updated_at: new Date().toISOString(),
      })
      .eq("id", primaryEvent.id);
    if (error) throw error;
  }
  await setHubOrdenForceLive(false);
  await upsertSiteSettings({
    [HUB_ORDEN_TEST_ACTIVE_KEY]: "true",
    [HUB_ORDEN_TEST_SCHEDULED_AT_KEY]: scheduledAt,
  });

  return { scheduledAt, wedding_date, ceremony_time };
}

export async function restoreHubOrdenScheduledTest(): Promise<void> {
  const state = await readHubOrdenScheduledTestState();
  if (!state.active) {
    throw new Error("No hay una prueba programada activa.");
  }

  if (state.backupWeddingDate != null) {
    await upsertSiteSettings({ wedding_date: state.backupWeddingDate });
  }
  if (state.backupCeremonyTime != null) {
    await setCeremonyTime(state.backupCeremonyTime);
  }

  if (state.backupEventId) {
    const { error } = await adminClient
      .from("wedding_events")
      .update({
        event_date: state.backupEventDate ?? null,
        event_time: state.backupEventTime ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", state.backupEventId);
    if (error) throw error;
  }

  await setHubOrdenForceLive(false);
  await deleteSiteSettings([
    HUB_ORDEN_TEST_ACTIVE_KEY,
    HUB_ORDEN_TEST_SCHEDULED_AT_KEY,
    HUB_ORDEN_TEST_BACKUP_WEDDING_DATE_KEY,
    HUB_ORDEN_TEST_BACKUP_CEREMONY_TIME_KEY,
    HUB_ORDEN_TEST_BACKUP_EVENT_ID_KEY,
    HUB_ORDEN_TEST_BACKUP_EVENT_DATE_KEY,
    HUB_ORDEN_TEST_BACKUP_EVENT_TIME_KEY,
  ]);
}
