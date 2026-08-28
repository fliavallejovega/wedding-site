"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { logAudioDebug } from "@/lib/admin/debug-audio-upload";
import { validateReceptionAudioUrlForSave } from "@/lib/invitation/validate-reception-audio-url";
import {
  getPersistedKeysForTypeSlug,
  invitationAudioConfigZod,
  type InvitationTypeSlug,
} from "@/modules/invitations/content-schema";

export type ActionResult = { error: string } | { success: true };

function formDataHas(fd: FormData, key: string): boolean {
  return typeof fd.has === "function" ? fd.has(key) : fd.get(key) !== null;
}

function formDataString(fd: FormData, key: string): string {
  return formDataHas(fd, key) ? String(fd.get(key) ?? "") : "";
}

export async function upsertContentAction(
  typeSlug: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const slug = typeSlug as InvitationTypeSlug;

  const { data: invType, error: typeError } = await adminClient
    .from("invitation_types")
    .select("id")
    .eq("slug", slug)
    .single();

  if (typeError || !invType) {
    return { error: "Invitation type not found." };
  }

  const invitation_type_id = invType.id;
  const keys = [...getPersistedKeysForTypeSlug(slug)];

  logAudioDebug("upsertContentAction start", { typeSlug: slug, keyCount: keys.length });

  const { data: existingRows } = await adminClient
    .from("wedding_content")
    .select("key, value")
    .eq("invitation_type_id", invitation_type_id);

  const existingMap = Object.fromEntries(
    (existingRows ?? []).map((r) => [r.key, r.value ?? ""])
  );

  const audioParse = invitationAudioConfigZod.safeParse({
    audio_fade_duration_ms: formData.get("audio_fade_duration_ms"),
    audio_start_volume: formData.get("audio_start_volume"),
    audio_party_volume: formData.get("audio_party_volume"),
  });
  if (!audioParse.success) {
    return { error: audioParse.error.issues[0]?.message ?? "Audio inválido." };
  }

  let resolvedMainAudio = "";
  let resolvedPartyAudio = "";

  if (slug === "invitation_type_a") {
    const hasA = formDataHas(formData, "audio_url");
    const hasM = formDataHas(formData, "main_audio_file_url");
    if (hasA || hasM) {
      resolvedMainAudio =
        formDataString(formData, "audio_url") || formDataString(formData, "main_audio_file_url") || "";
    } else {
      resolvedMainAudio =
        existingMap["audio_url"] || existingMap["main_audio_file_url"] || "";
    }
    const hasR = formDataHas(formData, "reception_audio_url");
    const hasP = formDataHas(formData, "party_audio_file_url");
    if (hasR || hasP) {
      resolvedPartyAudio =
        formDataString(formData, "reception_audio_url") ||
        formDataString(formData, "party_audio_file_url") ||
        "";
    }
    const receptionErrA = validateReceptionAudioUrlForSave(resolvedPartyAudio);
    if (receptionErrA) {
      return { error: receptionErrA };
    }
  }

  if (slug === "invitation_type_b") {
    const hasR = formDataHas(formData, "reception_audio_url");
    const hasP = formDataHas(formData, "party_audio_file_url");
    if (hasR || hasP) {
      resolvedPartyAudio =
        formDataString(formData, "reception_audio_url") ||
        formDataString(formData, "party_audio_file_url") ||
        "";
    } else {
      resolvedPartyAudio =
        existingMap["reception_audio_url"] || existingMap["party_audio_file_url"] || "";
    }
    const receptionErr = validateReceptionAudioUrlForSave(resolvedPartyAudio);
    if (receptionErr) {
      return { error: receptionErr };
    }
  }

  logAudioDebug("upsertContentAction resolved audio URLs", {
    typeSlug: slug,
    mainLen: resolvedMainAudio.length,
    partyLen: resolvedPartyAudio.length,
  });

  const upserts = keys.map((key) => {
    if (slug === "invitation_type_a") {
      if (key === "audio_url" || key === "main_audio_file_url") {
        const value = resolvedMainAudio;
        logAudioDebug("upsert row (dual main)", {
          key,
          valueLen: value.length,
          valuePreview: value.slice(0, 80),
        });
        return { invitation_type_id, key, value };
      }
    }
    if (slug === "invitation_type_b") {
      if (key === "reception_audio_url" || key === "party_audio_file_url") {
        const value = resolvedPartyAudio;
        logAudioDebug("upsert row (dual party)", {
          key,
          valueLen: value.length,
          valuePreview: value.slice(0, 80),
        });
        return { invitation_type_id, key, value };
      }
    }

    const raw = formData.get(key);
    const has = formDataHas(formData, key);
    const value = has ? String(raw ?? "") : (existingMap[key] ?? "");
    if (
      key === "audio_url" ||
      key === "reception_audio_url" ||
      key === "main_audio_file_url" ||
      key === "party_audio_file_url"
    ) {
      logAudioDebug("upsert row", {
        key,
        formDataHas: has,
        valueLen: value.length,
        valuePreview: value.slice(0, 80),
      });
    }
    return { invitation_type_id, key, value };
  });

  logAudioDebug("upsertContentAction Supabase upsert", {
    rowCount: upserts.length,
  });

  const { error } = await adminClient
    .from("wedding_content")
    .upsert(upserts, { onConflict: "invitation_type_id,key" });

  if (error) {
    logAudioDebug("upsertContentAction Supabase error", { message: error.message });
    return { error: error.message };
  }

  if (slug === "invitation_type_a") {
    const { data: invB, error: invBTypeErr } = await adminClient
      .from("invitation_types")
      .select("id")
      .eq("slug", "invitation_type_b")
      .single();
    if (invBTypeErr || !invB?.id) {
      logAudioDebug("upsertContentAction cross-save skipped: type B missing", {
        message: invBTypeErr?.message,
      });
    } else {
      const { error: crossErr } = await adminClient.from("wedding_content").upsert(
        [
          {
            invitation_type_id: invB.id,
            key: "reception_audio_url",
            value: resolvedPartyAudio,
          },
          {
            invitation_type_id: invB.id,
            key: "party_audio_file_url",
            value: resolvedPartyAudio,
          },
        ],
        { onConflict: "invitation_type_id,key" }
      );
      if (crossErr) {
        logAudioDebug("upsertContentAction cross-save party audio error", {
          message: crossErr.message,
        });
        return { error: crossErr.message };
      }
    }
  }

  logAudioDebug("upsertContentAction Supabase ok");

  await writeAuditLog({
    actorId: actor.id,
    action: "update_content",
    entity: "wedding_content",
    metadata: { typeSlug },
  });

  revalidatePath("/admin/content");
  revalidatePath("/admin/content/event/religious");
  revalidatePath("/admin/content/event/civil");
  revalidatePath(`/admin/content/${typeSlug}`);
  if (slug === "invitation_type_a") {
    revalidatePath("/admin/content/invitation_type_b");
  }
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
  revalidatePath("/invite");
  return { success: true };
}
