"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { loadGuestRowForAuthUser } from "@/lib/auth/guest-for-user";
import { isPartyModeEnabled } from "@/lib/party-mode/server";
import { requireAdmin } from "@/lib/auth/session";
import { writeAuditLog } from "@/server/admin/audit";

const completeSchema = z.object({
  challengeId: z.string().uuid(),
  photoUrl: z.string().url().optional(),
  galleryImageId: z.string().uuid().optional(),
});

type CompleteResult = { error: string } | { success: true; completionId: string };

export async function completeBingoChallengeAction(
  challengeId: string,
  photoUrl?: string,
  galleryImageId?: string
): Promise<CompleteResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "No autenticado." };

  const parsed = completeSchema.safeParse({ challengeId, photoUrl, galleryImageId });
  if (!parsed.success) return { error: "Datos inválidos." };

  const guestRow = await loadGuestRowForAuthUser(user.id, "id, name");
  if (!guestRow) return { error: "Invitado no encontrado." };
  const guest = guestRow as { id: string; name: string };

  const { data: challengeRow, error: challengeError } = await adminClient
    .from("bingo_challenges")
    .select("id, wedding_event_id, party_only, is_active")
    .eq("id", parsed.data.challengeId)
    .maybeSingle();

  if (challengeError || !challengeRow) {
    return { error: "Reto no encontrado." };
  }

  if (!challengeRow.is_active) {
    return { error: "Este reto no está disponible." };
  }

  if (challengeRow.party_only) {
    const partyModeEnabled = await isPartyModeEnabled();
    const { data: guestTypeRow } = await adminClient
      .from("guests")
      .select("invitation_types(slug)")
      .eq("id", guest.id)
      .maybeSingle();

    const inviteSlug = (
      guestTypeRow as { invitation_types?: { slug?: string } | null } | null
    )?.invitation_types?.slug;

    if (!partyModeEnabled || inviteSlug !== "invitation_type_b") {
      return { error: "Este reto solo está disponible en Party Mode para invitación B." };
    }
  }

  const { data, error } = await adminClient
    .from("bingo_completions")
    .upsert(
      {
        guest_id: guest.id,
        guest_name: guest.name ?? "",
        challenge_id: parsed.data.challengeId,
        photo_url: parsed.data.photoUrl ?? null,
        gallery_image_id: parsed.data.galleryImageId ?? null,
      },
      { onConflict: "guest_id,challenge_id", ignoreDuplicates: false }
    )
    .select("id")
    .single();

  if (error) {
    console.error("[bingo] completion upsert failed:", error);
    return { error: "No se pudo guardar el reto." };
  }

  return { success: true, completionId: data.id };
}

const updateChallengeSchema = z.object({
  id: z.string().uuid(),
  text: z.string().min(1).max(200),
  is_active: z.boolean().optional(),
});

type UpdateChallengeResult = { error: string } | { success: true };

export async function updateBingoChallengeAction(
  id: string,
  text: string,
  isActive?: boolean
): Promise<UpdateChallengeResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado." };

  const parsed = updateChallengeSchema.safeParse({ id, text, is_active: isActive });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };

  const update: { text: string; is_active?: boolean; updated_at: string } = {
    text: parsed.data.text,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.is_active !== undefined) update.is_active = parsed.data.is_active;

  const { error } = await adminClient
    .from("bingo_challenges")
    .update(update)
    .eq("id", parsed.data.id);

  if (error) {
    console.error("[bingo] challenge update failed:", error);
    return { error: "No se pudo actualizar el reto." };
  }

  return { success: true };
}

type ResetResult = { error: string } | { success: true; deleted: number };

export async function resetBingoCompletionsAction(eventId: string): Promise<ResetResult> {
  const actor = await requireAdmin();

  const parsed = z.string().uuid().safeParse(eventId);
  if (!parsed.success) return { error: "Evento inválido." };

  const { data: challenges, error: challengesError } = await adminClient
    .from("bingo_challenges")
    .select("id")
    .eq("wedding_event_id", parsed.data);

  if (challengesError) return { error: "No se pudieron obtener los retos." };

  const challengeIds = (challenges ?? []).map((c) => c.id);
  if (challengeIds.length === 0) return { success: true, deleted: 0 };

  const { error, count } = await adminClient
    .from("bingo_completions")
    .delete({ count: "exact" })
    .in("challenge_id", challengeIds);

  if (error) {
    console.error("[bingo] reset completions failed:", error);
    return { error: "No se pudo reiniciar el bingo." };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "bingo_reset",
    entity: "bingo_completions",
    entityId: eventId,
    metadata: { deleted: count ?? 0 },
  });

  revalidatePath("/admin/wedding/bingo");
  revalidatePath("/admin/wedding/[eventSlug]/bingo");

  return { success: true, deleted: count ?? 0 };
}
