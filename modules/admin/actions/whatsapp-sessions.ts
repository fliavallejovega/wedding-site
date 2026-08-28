"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import {
  createWasenderSession,
  getWasenderSessions,
  getWasenderSession,
  getWasenderQrCode,
  connectWasenderSession,
  disconnectWasenderSession,
  deleteWasenderSession,
} from "@/lib/wasender/sessions";
import { sendWhatsAppMessage } from "@/lib/wasender/send-message";
import {
  extractWasenderQrString,
  toDisplayableQrDataUrl,
} from "@/lib/wasender/qr";
import { isWasenderSessionConnected } from "@/lib/wasender/status";
import { isPhoneAlreadyTakenError } from "@/lib/wasender/errors";
import { normalizeInternationalPhone, inferCountryCodeFromE164 } from "@/lib/wasender/phone";
import { importRemoteSessionByPhone } from "@/lib/wasender/sync-db-sessions";

async function syncSessionRowFromWasender(sessionId: string) {
  const { data: row } = await adminClient
    .from("whatsapp_sessions_config")
    .select("id, external_session_id")
    .eq("id", sessionId)
    .single();

  if (!row) return { error: "Sesión no encontrada." as const };

  const { data, error } = await getWasenderSession(row.external_session_id);
  if (error || !data) {
    return { error: error ?? "No se pudo consultar WasenderAPI." as const };
  }

  await adminClient
    .from("whatsapp_sessions_config")
    .update({
      status: data.status,
      phone_number: data.phone_number,
      api_key: data.api_key,
    })
    .eq("id", sessionId);

  return {
    status: data.status,
    connected: isWasenderSessionConnected(data.status),
  };
}

export async function syncAllWhatsAppSessionsAction(): Promise<ActionResult> {
  await requireAdmin();

  const { data: rows } = await adminClient
    .from("whatsapp_sessions_config")
    .select("id");

  for (const row of rows ?? []) {
    await syncSessionRowFromWasender(row.id);
  }

  revalidatePath("/admin/whatsapp");
  return { success: true };
}

export async function checkSessionStatusAction(
  sessionId: string
): Promise<
  | { connected: true; status: string }
  | { connected: false; status: string; error?: string }
> {
  await requireAdmin();

  const synced = await syncSessionRowFromWasender(sessionId);
  if ("error" in synced) {
    return { connected: false, status: "unknown", error: synced.error };
  }

  if (synced.connected) {
    revalidatePath("/admin/whatsapp");
    return { connected: true, status: synced.status };
  }

  return { connected: false, status: synced.status };
}

export async function deleteWhatsAppSessionAction(
  sessionId: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: row } = await adminClient
    .from("whatsapp_sessions_config")
    .select("external_session_id, name, is_default")
    .eq("id", sessionId)
    .single();

  if (!row) return { error: "Sesión no encontrada." };

  const { error: apiError } = await deleteWasenderSession(row.external_session_id);
  if (apiError) return { error: apiError };

  const { error: dbError } = await adminClient
    .from("whatsapp_sessions_config")
    .delete()
    .eq("id", sessionId);

  if (dbError) return { error: dbError.message };

  if (row.is_default) {
    const { data: remaining } = await adminClient
      .from("whatsapp_sessions_config")
      .select("id")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (remaining) {
      await adminClient
        .from("whatsapp_sessions_config")
        .update({ is_default: true })
        .eq("id", remaining.id);
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_whatsapp_session",
    entity: "whatsapp_sessions_config",
    entityId: sessionId,
    metadata: { name: row.name },
  });

  revalidatePath("/admin/whatsapp");
  return { success: true };
}

const createSchema = z.object({
  name: z.string().min(2),
  phone_number: z.string().min(7),
});

export type ActionResult =
  | { success: true; sessionId?: string }
  | { error: string };

export async function createWhatsAppSessionAction(
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    phone_number: formData.get("phone_number"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let phoneNumber: string;
  try {
    phoneNumber = normalizeInternationalPhone(parsed.data.phone_number);
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Número de teléfono inválido.",
    };
  }

  const { data: apiData, error: apiError } = await createWasenderSession({
    name: parsed.data.name,
    phone_number: phoneNumber,
    account_protection: true,
    log_messages: false,
    read_incoming_messages: false,
  });

  if (apiError || !apiData) {
    if (apiError && isPhoneAlreadyTakenError(apiError)) {
      const imported = await importRemoteSessionByPhone(
        phoneNumber,
        parsed.data.name,
        actor.id
      );
      if (imported) {
        await writeAuditLog({
          actorId: actor.id,
          action: "import_whatsapp_session",
          entity: "whatsapp_sessions_config",
          entityId: imported.id,
          metadata: { phone: phoneNumber },
        });
        revalidatePath("/admin/whatsapp");
        return { success: true, sessionId: imported.id };
      }
      return {
        error:
          "Ese número ya existe en Wasender pero no se pudo importar. Recarga la página de WhatsApp.",
      };
    }
    return { error: apiError ?? "Error WasenderAPI" };
  }

  const { data: inserted, error: dbError } = await adminClient
    .from("whatsapp_sessions_config")
    .insert({
      external_session_id: apiData.id,
      name: apiData.name,
      phone_number: apiData.phone_number,
      api_key: apiData.api_key,
      status: apiData.status,
      created_by: actor.id,
    })
    .select("id")
    .single();

  if (dbError || !inserted) return { error: dbError?.message ?? "Error guardando sesión." };

  // First session becomes default automatically
  const { count } = await adminClient
    .from("whatsapp_sessions_config")
    .select("id", { count: "exact", head: true });

  if (count === 1) {
    await adminClient
      .from("whatsapp_sessions_config")
      .update({ is_default: true })
      .eq("id", inserted.id);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "create_whatsapp_session",
    entity: "whatsapp_sessions_config",
    metadata: { name: apiData.name },
  });

  revalidatePath("/admin/whatsapp");
  return { success: true, sessionId: inserted.id };
}

export async function setDefaultSessionAction(
  sessionId: string
): Promise<ActionResult> {
  await requireAdmin();

  // Unset all defaults first
  await adminClient
    .from("whatsapp_sessions_config")
    .update({ is_default: false })
    .eq("is_default", true);

  const { error } = await adminClient
    .from("whatsapp_sessions_config")
    .update({ is_default: true })
    .eq("id", sessionId);

  if (error) return { error: error.message };
  revalidatePath("/admin/whatsapp");
  return { success: true };
}

export async function disconnectSessionAction(
  sessionId: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: row } = await adminClient
    .from("whatsapp_sessions_config")
    .select("external_session_id")
    .eq("id", sessionId)
    .single();

  if (!row) return { error: "Sesión no encontrada." };

  await disconnectWasenderSession(row.external_session_id);

  await adminClient
    .from("whatsapp_sessions_config")
    .update({ status: "disconnected" })
    .eq("id", sessionId);

  await writeAuditLog({
    actorId: actor.id,
    action: "disconnect_whatsapp_session",
    entity: "whatsapp_sessions_config",
    entityId: sessionId,
  });

  revalidatePath("/admin/whatsapp");
  return { success: true };
}

export async function getQrCodeAction(
  sessionId: string
): Promise<{ qr: string } | { error: string }> {
  await requireAdmin();

  const { data: row } = await adminClient
    .from("whatsapp_sessions_config")
    .select("external_session_id")
    .eq("id", sessionId)
    .single();

  if (!row) return { error: "Sesión no encontrada." };

  // Try to connect first to trigger QR generation
  const connectResult = await connectWasenderSession(row.external_session_id);

  const { data, error } = await getWasenderQrCode(row.external_session_id);

  const rawQr =
    extractWasenderQrString(connectResult.data) ??
    extractWasenderQrString(data);

  if (error && !rawQr) return { error: error ?? "No se pudo obtener QR." };
  if (!rawQr) return { error: "No se pudo obtener QR." };

  const qr = await toDisplayableQrDataUrl(rawQr);
  return { qr };
}

export async function sendTestMessageAction(
  formData: FormData
): Promise<ActionResult> {
  await requireAdmin();

  const phone = formData.get("phone")?.toString();
  const message = formData.get("message")?.toString() ?? "Mensaje de prueba";
  const sessionId = formData.get("session_id")?.toString();

  if (!phone || !sessionId) return { error: "Teléfono y sesión son requeridos." };

  const { data: row } = await adminClient
    .from("whatsapp_sessions_config")
    .select("api_key, phone_number")
    .eq("id", sessionId)
    .single();

  if (!row) return { error: "Sesión no encontrada." };

  let normalizedPhone: string;
  try {
    normalizedPhone = normalizeInternationalPhone(
      phone,
      inferCountryCodeFromE164(row.phone_number) ??
        process.env.WASENDER_DEFAULT_COUNTRY_CODE ??
        "507"
    );
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Número de teléfono inválido.",
    };
  }

  const result = await sendWhatsAppMessage({
    sessionApiKey: row.api_key,
    to: normalizedPhone,
    text: message,
    sessionPhone: row.phone_number,
  });

  if (!result.success) return { error: result.error ?? "Error enviando." };
  return { success: true };
}
