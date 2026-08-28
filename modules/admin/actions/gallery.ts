"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import type { GalleryImageStatus } from "@/types/database";

export type ActionResult = { error: string } | { success: true };

const statusSchema = z.enum(["pending", "approved", "hidden", "deleted"]);
const settingKeySchema = z.enum([
  "gallery_enabled",
  "moderation_enabled",
  "public_gallery_enabled",
  "gallery_public_uploads_enabled",
]);

function revalidateGalleryPaths(eventSlug?: string) {
  revalidatePath("/admin/gallery");
  if (eventSlug) {
    revalidatePath(`/admin/wedding/${eventSlug}/gallery`);
    revalidatePath(`/gallery/${eventSlug}`);
  }
  revalidatePath("/gallery");
}

export async function updateImageStatusAction(
  imageId: string,
  status: GalleryImageStatus,
  eventSlug?: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { error: "Estado inválido." };

  const { error } = await adminClient
    .from("gallery_images")
    .update({ status: parsed.data })
    .eq("id", imageId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_gallery_image_status",
    entity: "gallery_images",
    entityId: imageId,
    metadata: { status: parsed.data },
  });

  revalidateGalleryPaths(eventSlug);
  return { success: true };
}

export async function approveAllPendingAction(
  weddingEventId?: string,
  eventSlug?: string
): Promise<ActionResult & { count?: number }> {
  const actor = await requireAdmin();

  let query = adminClient.from("gallery_images").select("id").eq("status", "pending");
  if (weddingEventId) {
    query = query.eq("wedding_event_id", weddingEventId);
  }

  const { data: pending, error: fetchError } = await query;
  if (fetchError) return { error: fetchError.message };
  if (!pending || pending.length === 0) return { success: true, count: 0 };

  const ids = pending.map((r) => r.id);

  const { error } = await adminClient
    .from("gallery_images")
    .update({ status: "approved" })
    .in("id", ids);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "approve_all_pending_gallery",
    entity: "gallery_images",
    metadata: { count: ids.length, weddingEventId: weddingEventId ?? null },
  });

  revalidateGalleryPaths(eventSlug);
  return { success: true, count: ids.length };
}

export async function updateGallerySettingAction(
  key: string,
  value: string,
  eventSlug?: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = settingKeySchema.safeParse(key);
  if (!parsed.success) return { error: "Clave de ajuste inválida." };

  const { error } = await adminClient
    .from("site_settings")
    .upsert({ key: parsed.data, value, updated_by: actor.id }, { onConflict: "key" });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_gallery_setting",
    entity: "site_settings",
    metadata: { key, value },
  });

  revalidateGalleryPaths(eventSlug);
  return { success: true };
}
