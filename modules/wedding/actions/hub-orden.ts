"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import {
  activateHubOrdenIfDue,
  readHubOrdenForceLive,
  setHubOrdenForceLive,
} from "@/lib/guest-hub/hub-orden-live";
import {
  readHubOrdenScheduledTestState,
  restoreHubOrdenScheduledTest,
  scheduleHubOrdenAutoTest,
  type HubOrdenScheduledTestState,
} from "@/lib/guest-hub/hub-orden-scheduled-test";
import { writeAuditLog } from "@/server/admin/audit";

export type HubOrdenActionResult =
  | { error: string }
  | { success: true; forceLive: boolean }
  | { success: true; cron: { activated: boolean; forced?: boolean; reason?: string } }
  | {
      success: true;
      scheduled: {
        scheduledAt: string;
        wedding_date: string;
        ceremony_time: string;
        minutes: number;
      };
      state: HubOrdenScheduledTestState;
    }
  | { success: true; restored: true };

function revalidateHubOrdenPaths() {
  revalidatePath("/invite");
  revalidatePath("/admin/wedding/timeline");
  revalidatePath("/admin/wedding", "layout");
}

export async function toggleHubOrdenForceLiveAction(
  enabled: boolean
): Promise<HubOrdenActionResult> {
  const actor = await requireAdmin();
  await setHubOrdenForceLive(enabled);
  await writeAuditLog({
    actorId: actor.id,
    action: enabled ? "enable" : "disable",
    entity: "site_settings",
    entityId: "hub_orden_force_live",
  });
  revalidateHubOrdenPaths();
  return { success: true, forceLive: enabled };
}

export async function runHubOrdenCronTestAction(): Promise<HubOrdenActionResult> {
  const actor = await requireAdmin();
  const result = await activateHubOrdenIfDue(true);
  await writeAuditLog({
    actorId: actor.id,
    action: "test_cron",
    entity: "hub_orden_live",
    entityId: result.activated ? "activated" : "skipped",
  });
  revalidateHubOrdenPaths();
  return {
    success: true,
    cron: result.activated
      ? { activated: true, forced: result.forced }
      : { activated: false, reason: result.reason },
  };
}

export async function scheduleHubOrdenAutoTestAction(
  minutes: number
): Promise<HubOrdenActionResult> {
  const actor = await requireAdmin();
  try {
    const result = await scheduleHubOrdenAutoTest(minutes);
    await writeAuditLog({
      actorId: actor.id,
      action: "schedule_auto_test",
      entity: "hub_orden_live",
      entityId: result.scheduledAt,
      metadata: { minutes, ...result },
    });
    revalidateHubOrdenPaths();
    const state = await readHubOrdenScheduledTestState();
    return { success: true, scheduled: { ...result, minutes }, state };
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo programar la prueba.";
    return { error: message };
  }
}

export async function restoreHubOrdenScheduledTestAction(): Promise<HubOrdenActionResult> {
  const actor = await requireAdmin();
  try {
    await restoreHubOrdenScheduledTest();
    await writeAuditLog({
      actorId: actor.id,
      action: "restore_scheduled_test",
      entity: "hub_orden_live",
      entityId: "restored",
    });
    revalidateHubOrdenPaths();
    return { success: true, restored: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo restaurar la fecha.";
    return { error: message };
  }
}

export async function getHubOrdenForceLiveState(): Promise<boolean> {
  await requireAdmin();
  return readHubOrdenForceLive();
}

export async function getHubOrdenScheduledTestState(): Promise<HubOrdenScheduledTestState> {
  await requireAdmin();
  return readHubOrdenScheduledTestState();
}
