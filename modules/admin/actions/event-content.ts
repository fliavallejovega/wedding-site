"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { PER_EVENT_CONTENT_KEYS } from "@/lib/wedding-events/event-content";
import type { InvitationPhoto, MemoriesPhotoSection } from "@/types/database";

export type ActionResult = { error: string } | { success: true };

export type AddEventPhotoResult =
  | { success: true; photo: InvitationPhoto }
  | { error: string };

/**
 * Upsert per-event CMS content (gap #2). Only keys in PER_EVENT_CONTENT_KEYS are
 * persisted; everything else stays global. Additive — never touches
 * wedding_content / invitation_types. Civil starts empty; rows only appear when
 * the admin saves a non-default value.
 */
export async function upsertEventContentAction(
  weddingEventId: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: event, error: eventError } = await adminClient
    .from("wedding_events")
    .select("id")
    .eq("id", weddingEventId)
    .single();

  if (eventError || !event) return { error: "Evento no encontrado." };

  const upserts: { wedding_event_id: string; key: string; value: string }[] = [];
  const keysToClear: string[] = [];
  const INHERITABLE_TEXT_KEYS = new Set([
    "couple_names",
    "wedding_date",
    "ceremony_time",
  ]);

  for (const key of PER_EVENT_CONTENT_KEYS) {
    if (!formData.has(key)) continue;
    const value = String(formData.get(key) ?? "");
    if (
      value.trim() === "" &&
      key !== "memories_sections_json" &&
      key !== "memories_section_order_json" &&
      !key.endsWith("_enabled")
    ) {
      if (INHERITABLE_TEXT_KEYS.has(key)) keysToClear.push(key);
      continue;
    }
    upserts.push({
      wedding_event_id: weddingEventId,
      key,
      value,
    });
  }

  if (keysToClear.length > 0) {
    const { error: deleteError } = await adminClient
      .from("wedding_event_content")
      .delete()
      .eq("wedding_event_id", weddingEventId)
      .in("key", keysToClear);
    if (deleteError) return { error: deleteError.message };
  }

  if (upserts.length === 0) {
    if (keysToClear.length === 0) return { success: true };
  } else {
    const { error } = await adminClient
      .from("wedding_event_content")
      .upsert(upserts, { onConflict: "wedding_event_id,key" });

    if (error) return { error: error.message };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "update_event_content",
    entity: "wedding_event_content",
    entityId: weddingEventId,
    metadata: { keyCount: upserts.length, clearedKeys: keysToClear },
  });

  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  return { success: true };
}

/** Add a gallery photo to an event. */
export async function addEventPhotoAction(
  weddingEventId: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const url = String(formData.get("url") ?? "").trim();
  if (!url) return { error: "URL de foto requerida." };
  const caption = String(formData.get("caption") ?? "").trim() || null;

  const { data: maxRow } = await adminClient
    .from("wedding_event_photos")
    .select("display_order")
    .eq("wedding_event_id", weddingEventId)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxRow?.display_order ?? -1) + 1;

  const { error } = await adminClient.from("wedding_event_photos").insert({
    wedding_event_id: weddingEventId,
    url,
    caption,
    display_order: nextOrder,
  });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "add_event_photo",
    entity: "wedding_event_photos",
    entityId: weddingEventId,
  });

  revalidatePath(`/admin/content/event/${weddingEventId}`);
  return { success: true };
}

/**
 * Add a per-event gallery photo assigned to a Memories slot
 * (hero / torn_a / torn_b / rsvp). Returns the created photo so the slot manager
 * can update its local state without a full reload.
 */
export async function addEventPhotoSlotAction(
  weddingEventId: string,
  url: string,
  caption: string,
  memoriesSection: MemoriesPhotoSection
): Promise<AddEventPhotoResult> {
  const actor = await requireAdmin();
  const cleanUrl = url.trim();
  if (!cleanUrl) return { error: "URL de foto requerida." };

  const { data: event, error: eventError } = await adminClient
    .from("wedding_events")
    .select("id")
    .eq("id", weddingEventId)
    .single();

  if (eventError || !event) return { error: "Evento no encontrado." };

  const { data: maxRow } = await adminClient
    .from("wedding_event_photos")
    .select("display_order")
    .eq("wedding_event_id", weddingEventId)
    .eq("memories_section", memoriesSection)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (maxRow?.display_order ?? -1) + 1;

  const { data: inserted, error } = await adminClient
    .from("wedding_event_photos")
    .insert({
      wedding_event_id: weddingEventId,
      url: cleanUrl,
      caption: caption.trim() || null,
      display_order: nextOrder,
      memories_section: memoriesSection,
    })
    .select("id, url, caption, display_order, memories_section")
    .single();

  if (error || !inserted) return { error: error?.message ?? "No se pudo guardar la foto." };

  await writeAuditLog({
    actorId: actor.id,
    action: "add_event_photo",
    entity: "wedding_event_photos",
    entityId: weddingEventId,
    metadata: { memoriesSection },
  });

  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  return { success: true, photo: inserted as InvitationPhoto };
}

/** Remove a gallery photo from an event. */
export async function deleteEventPhotoAction(photoId: string): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: photo } = await adminClient
    .from("wedding_event_photos")
    .select("wedding_event_id")
    .eq("id", photoId)
    .single();

  const { error } = await adminClient
    .from("wedding_event_photos")
    .delete()
    .eq("id", photoId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_event_photo",
    entity: "wedding_event_photos",
    entityId: photoId,
  });

  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  return { success: true };
}
