"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import type { InvitationPhoto, MemoriesPhotoSection } from "@/types/database";

export type PhotoActionResult = { success: true } | { error: string };

export type AddInvitationPhotoResult =
  | { success: true; photo: InvitationPhoto }
  | { error: string };

export async function addInvitationPhotoAction(
  typeSlug: string,
  url: string,
  caption: string,
  memoriesSection?: MemoriesPhotoSection | null
): Promise<AddInvitationPhotoResult> {
  await requireAdmin();

  const { data: invType } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", typeSlug as "invitation_type_a" | "invitation_type_b")
    .single();

  if (!invType) return { error: "Invitation type not found." };

  let orderQuery = adminClient
    .from("invitation_photos")
    .select("display_order")
    .eq("invitation_type_id", invType.id)
    .order("display_order", { ascending: false })
    .limit(1);

  if (memoriesSection) {
    orderQuery = orderQuery.eq("memories_section", memoriesSection);
  }

  const { data: last } = await orderQuery.maybeSingle();

  const nextOrder = last ? last.display_order + 1 : 0;

  const { data: inserted, error } = await adminClient
    .from("invitation_photos")
    .insert({
      invitation_type_id: invType.id,
      url,
      caption: caption || null,
      display_order: nextOrder,
      memories_section: memoriesSection ?? null,
    })
    .select("id, url, caption, display_order, memories_section")
    .single();

  if (error || !inserted) return { error: error?.message ?? "No se pudo guardar la foto." };

  revalidatePath(`/admin/content/${typeSlug}`);
  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  revalidatePath("/invite");
  return { success: true, photo: inserted as InvitationPhoto };
}

export async function deleteInvitationPhotoAction(
  photoId: string,
  typeSlug: string
): Promise<PhotoActionResult> {
  await requireAdmin();

  const { error } = await adminClient
    .from("invitation_photos")
    .delete()
    .eq("id", photoId);

  if (error) return { error: error.message };

  revalidatePath(`/admin/content/${typeSlug}`);
  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  revalidatePath("/invite");
  return { success: true };
}

export async function reorderInvitationPhotosAction(
  photos: { id: string; display_order: number }[],
  typeSlug: string
): Promise<PhotoActionResult> {
  await requireAdmin();

  const updates = photos.map(({ id, display_order }) =>
    adminClient.from("invitation_photos").update({ display_order }).eq("id", id)
  );

  await Promise.all(updates);

  revalidatePath(`/admin/content/${typeSlug}`);
  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  revalidatePath("/invite");
  return { success: true };
}

export async function getInvitationPhotosAction(typeSlug: string): Promise<InvitationPhoto[]> {
  const { data: invType } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", typeSlug as "invitation_type_a" | "invitation_type_b")
    .single();

  if (!invType) return [];

  const { data } = await adminClient
    .from("invitation_photos")
    .select("id, url, caption, display_order, memories_section")
    .eq("invitation_type_id", invType.id)
    .order("display_order");

  return (data ?? []) as InvitationPhoto[];
}
