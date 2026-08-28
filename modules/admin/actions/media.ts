"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

export async function deleteMediaFormAction(formData: FormData): Promise<void> {
  const mediaId = formData.get("mediaId");
  if (typeof mediaId !== "string" || !mediaId) {
    console.error("[media] delete: ID inválido");
    return;
  }
  const result = await softDeleteMediaAction(mediaId);
  if ("error" in result) {
    console.error("[media] delete:", result.error);
  }
}

export async function softDeleteMediaAction(
  mediaId: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("cms_media")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", mediaId);

  if (error) {
    return { error: error.message };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_media",
    entity: "cms_media",
    entityId: mediaId,
  });

  revalidatePath("/admin/media");
  return { success: true };
}
