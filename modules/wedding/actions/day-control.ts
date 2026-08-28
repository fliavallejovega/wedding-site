"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const statusSchema = z.object({
  status:             z.enum(["pending","active","completed","delayed","skipped"]),
  actual_start_time:  z.string().nullable().optional(),
  actual_end_time:    z.string().nullable().optional(),
  delay_minutes:      z.coerce.number().int().min(0).default(0),
  notes:              z.string().optional(),
});

export async function upsertDayEventStatusAction(
  timelineEventId: string,
  data: {
    status: string;
    actual_start_time?: string | null;
    actual_end_time?: string | null;
    delay_minutes?: number;
    notes?: string;
  }
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = statusSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Use adminClient so RLS service-role can upsert
  const { error } = await adminClient.from("wedding_day_event_status").upsert({
    timeline_event_id: timelineEventId,
    ...parsed.data,
    updated_by: actor.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: "timeline_event_id" });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "day_status_update",
    entity: "wedding_day_event_status",
    entityId: timelineEventId,
    metadata: { status: parsed.data.status },
  });

  revalidatePath("/admin/wedding/day-control");
  return { success: true };
}

export async function resetAllDayStatusAction(): Promise<ActionResult> {
  const actor = await requireAdmin();
  const { error } = await adminClient.from("wedding_day_event_status").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  if (error) return { error: error.message };
  await writeAuditLog({ actorId: actor.id, action: "day_reset_all", entity: "wedding_day_event_status" });
  revalidatePath("/admin/wedding/day-control");
  return { success: true };
}
