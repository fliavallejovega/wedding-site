"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { PARTY_MODE_SETTING_KEY } from "@/lib/party-mode/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true; enabled: boolean };

const toggleSchema = z.object({
  enabled: z.boolean(),
});

export async function togglePartyModeAction(enabled: boolean): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = toggleSchema.safeParse({ enabled });
  if (!parsed.success) return { error: "Datos inválidos." };

  const { error } = await adminClient.from("site_settings").upsert(
    {
      key: PARTY_MODE_SETTING_KEY,
      value: parsed.data.enabled ? "true" : "false",
      updated_by: actor.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) return { error: "No se pudo actualizar el Party Mode." };

  await writeAuditLog({
    actorId: actor.id,
    action: parsed.data.enabled ? "party_mode_enabled" : "party_mode_disabled",
    entity: "site_settings",
    entityId: PARTY_MODE_SETTING_KEY,
  });

  revalidatePath("/admin");
  revalidatePath("/invite");
  revalidatePath("/gallery", "layout");

  return { success: true, enabled: parsed.data.enabled };
}
