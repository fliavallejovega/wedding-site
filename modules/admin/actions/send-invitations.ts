"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { sendInvitationEmail } from "@/lib/email/send-invitation";
import { sendWhatsAppMessage } from "@/lib/wasender/send-message";
import { buildWhatsAppInvitationMessage } from "@/lib/wasender/invitation-message";
import { getWhatsAppInvitationTemplate } from "@/lib/wasender/invitation-template-settings";
import { getWhatsAppWeddingDetails } from "@/lib/wasender/wedding-details";
import { getSiteUrl } from "@/lib/site-url";
import { getWhatsAppInvitationImageUrl } from "@/lib/wasender/invitation-image";
import { getInvitationHeroImageUrl } from "@/lib/invitation/hero-image-url";
import { buildWhatsAppWebSendUrl } from "@/lib/wasender/whatsapp-web-url";
import { inferCountryCodeFromE164, normalizeInternationalPhone } from "@/lib/wasender/phone";


async function getGuestForSending(guestId: string) {
  const { data, error } = await adminClient
    .from("guests")
    .select("id, name, username, email, phone, approval_status, credentials_generated_at")
    .eq("id", guestId)
    .single();

  if (error || !data) return null;
  return data;
}

async function getSiteSettings(eventSlug?: string): Promise<{
  couple_names: string;
  wedding_date: string;
  wedding_time: string;
}> {
  return getWhatsAppWeddingDetails(eventSlug);
}

async function getDefaultWaSession() {
  const { data } = await adminClient
    .from("whatsapp_sessions_config")
    .select("api_key, external_session_id, phone_number")
    .eq("is_default", true)
    .single();
  return data;
}

async function writeDeliveryLog(params: {
  guestId: string;
  channel: "email" | "whatsapp";
  status: "sent" | "failed";
  provider: string;
  providerId?: string;
  errorMessage?: string;
}) {
  await adminClient.from("invitation_delivery_logs").insert({
    guest_id: params.guestId,
    channel: params.channel,
    status: params.status,
    provider: params.provider,
    provider_message_id: params.providerId ?? null,
    error_message: params.errorMessage ?? null,
    sent_at: params.status === "sent" ? new Date().toISOString() : null,
  });
}

// ── Email ─────────────────────────────────────────────────────────────────────

export async function sendInvitationEmailAction(
  guestId: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const guest = await getGuestForSending(guestId);
  if (!guest) return { error: "Invitado no encontrado." };
  if (guest.approval_status !== "approved")
    return { error: "El invitado no está aprobado." };
  if (!guest.email) return { error: "El invitado no tiene email registrado." };
  if (!guest.username) return { error: "El invitado no tiene credenciales generadas." };

  const settings = await getSiteSettings();
  const heroImageUrl = await getInvitationHeroImageUrl();
  const vars = {
    guest_name: guest.name,
    invite_url: `${getSiteUrl()}/login`,
    couple_names: settings.couple_names,
    wedding_date: settings.wedding_date,
    hero_image_url: heroImageUrl ?? "",
  };

  const result = await sendInvitationEmail(guest.email, vars, { guestId });

  await writeDeliveryLog({
    guestId,
    channel: "email",
    status: result.success ? "sent" : "failed",
    provider: "resend",
    providerId: result.messageId,
    errorMessage: result.error,
  });

  if (!result.success) return { error: result.error ?? "Error enviando email." };

  await adminClient
    .from("guests")
    .update({ invitation_sent_at: new Date().toISOString() })
    .eq("id", guestId);

  await writeAuditLog({
    actorId: actor.id,
    action: "send_invitation_email",
    entity: "guests",
    entityId: guestId,
    metadata: { email: guest.email },
  });

  revalidatePath("/admin/guests");
  return { success: true };
}

// ── WhatsApp ──────────────────────────────────────────────────────────────────

export async function sendWhatsAppInvitationAction(
  guestId: string,
  eventSlug?: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const guest = await getGuestForSending(guestId);
  if (!guest) return { error: "Invitado no encontrado." };
  if (guest.approval_status !== "approved")
    return { error: "El invitado no está aprobado." };
  if (!guest.phone) return { error: "El invitado no tiene teléfono registrado." };
  if (!guest.username) return { error: "El invitado no tiene credenciales generadas." };

  const session = await getDefaultWaSession();
  if (!session) return { error: "No hay sesión de WhatsApp configurada como default." };

  const settings = await getSiteSettings(eventSlug);
  const waImageUrl = await getWhatsAppInvitationImageUrl();
  const waTemplate = await getWhatsAppInvitationTemplate();
  const vars = {
    guest_name: guest.name,
    invite_url: `${getSiteUrl()}/login`,
    couple_names: settings.couple_names,
    wedding_date: settings.wedding_date,
    wedding_time: settings.wedding_time,
  };

  const message = buildWhatsAppInvitationMessage(vars, waTemplate);
  const result = await sendWhatsAppMessage({
    sessionApiKey: session.api_key,
    to: guest.phone,
    text: message,
    imageUrl: waImageUrl,
    sessionPhone: session.phone_number,
  });

  await writeDeliveryLog({
    guestId,
    channel: "whatsapp",
    status: result.success ? "sent" : "failed",
    provider: "wasenderapi",
    providerId: result.messageId?.toString(),
    errorMessage: result.error,
  });

  if (!result.success)
    return { error: result.error ?? "Error enviando WhatsApp." };

  await adminClient
    .from("guests")
    .update({ whatsapp_sent_at: new Date().toISOString() })
    .eq("id", guestId);

  await writeAuditLog({
    actorId: actor.id,
    action: "send_invitation_whatsapp",
    entity: "guests",
    entityId: guestId,
    metadata: { phone: guest.phone },
  });

  revalidatePath("/admin/guests");
  return { success: true };
}

export async function resendWhatsAppInvitationAction(
  guestId: string,
  eventSlug?: string
): Promise<{ success: true } | { error: string }> {
  const result = await sendWhatsAppInvitationAction(guestId, eventSlug);
  if ("success" in result && eventSlug) {
    revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
    revalidatePath(`/admin/wedding/${eventSlug}/rsvp`);
  }
  return result;
}

/** Marca la invitación como enviada por WhatsApp sin disparar el proveedor. */
export async function markWhatsAppInvitationManuallyAction(
  guestId: string,
  eventSlug?: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const guest = await getGuestForSending(guestId);
  if (!guest) return { error: "Invitado no encontrado." };

  const { error } = await adminClient
    .from("guests")
    .update({ whatsapp_sent_at: new Date().toISOString() })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "mark_whatsapp_sent_manual",
    entity: "guests",
    entityId: guestId,
    metadata: { guest_name: guest.name },
  });

  revalidatePath("/admin/guests");
  if (eventSlug) {
    revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
    revalidatePath(`/admin/wedding/${eventSlug}/rsvp`);
  }
  return { success: true };
}

/** Quita la marca de WhatsApp enviado (corrección manual). */
export async function unmarkWhatsAppInvitationAction(
  guestId: string,
  eventSlug?: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const guest = await getGuestForSending(guestId);
  if (!guest) return { error: "Invitado no encontrado." };

  const { error } = await adminClient
    .from("guests")
    .update({ whatsapp_sent_at: null })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "unmark_whatsapp_sent",
    entity: "guests",
    entityId: guestId,
    metadata: { guest_name: guest.name },
  });

  revalidatePath("/admin/guests");
  if (eventSlug) {
    revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
    revalidatePath(`/admin/wedding/${eventSlug}/rsvp`);
  }
  return { success: true };
}

/** URL de WhatsApp Web con el mensaje de invitación precargado (envío manual). */
export async function getWhatsAppManualSendUrlAction(
  guestId: string,
  eventSlug?: string
): Promise<{ url: string } | { error: string }> {
  await requireAdmin();

  const guest = await getGuestForSending(guestId);
  if (!guest) return { error: "Invitado no encontrado." };
  if (!guest.phone?.trim()) return { error: "El invitado no tiene teléfono registrado." };

  const session = await getDefaultWaSession();
  const settings = await getSiteSettings(eventSlug);
  const waTemplate = await getWhatsAppInvitationTemplate();
  const message = buildWhatsAppInvitationMessage(
    {
      guest_name: guest.name,
      invite_url: `${getSiteUrl()}/login`,
      couple_names: settings.couple_names,
      wedding_date: settings.wedding_date,
      wedding_time: settings.wedding_time,
    },
    waTemplate
  );

  let normalizedPhone: string;
  try {
    normalizedPhone = normalizeInternationalPhone(
      guest.phone,
      inferCountryCodeFromE164(session?.phone_number) ??
        process.env.WASENDER_DEFAULT_COUNTRY_CODE ??
        "507"
    );
  } catch {
    return { error: "El teléfono del invitado no es válido." };
  }

  try {
    const url = buildWhatsAppWebSendUrl(normalizedPhone, message);
    return { url };
  } catch {
    return { error: "No se pudo generar el enlace de WhatsApp." };
  }
}

// ── Bulk ──────────────────────────────────────────────────────────────────────

export async function bulkSendEmailAction(
  guestIds: string[]
): Promise<{ sent: number; failed: number; errors: string[] }> {
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const id of guestIds) {
    const res = await sendInvitationEmailAction(id);
    if ("success" in res) sent++;
    else {
      failed++;
      errors.push(`${id}: ${res.error}`);
    }
  }
  return { sent, failed, errors };
}

export async function bulkSendWhatsAppAction(
  guestIds: string[]
): Promise<{ sent: number; failed: number; errors: string[] }> {
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const id of guestIds) {
    const res = await sendWhatsAppInvitationAction(id);
    if ("success" in res) sent++;
    else {
      failed++;
      errors.push(`${id}: ${res.error}`);
    }
  }
  return { sent, failed, errors };
}

const WA_BROADCAST_DELAY_MS = 650;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function broadcastWhatsAppForEventAction(
  eventSlug: string,
  options?: { onlyUnsent?: boolean; resendAll?: boolean }
): Promise<
  | { success: true; sent: number; failed: number; total: number; errors: string[] }
  | { error: string }
> {
  const actor = await requireAdmin();

  const session = await getDefaultWaSession();
  if (!session) {
    return { error: "No hay sesión de WhatsApp configurada como predeterminada." };
  }

  const { getWhatsAppBroadcastTargetsForEvent } = await import(
    "@/modules/admin/queries/event-comms"
  );
  const onlyUnsent = options?.resendAll ? false : (options?.onlyUnsent ?? true);
  const guestIds = await getWhatsAppBroadcastTargetsForEvent(eventSlug, onlyUnsent);

  if (guestIds.length === 0) {
    return { success: true, sent: 0, failed: 0, total: 0, errors: [] };
  }

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];

  for (let i = 0; i < guestIds.length; i++) {
    const id = guestIds[i]!;
    const res = await sendWhatsAppInvitationAction(id, eventSlug);
    if ("success" in res) sent++;
    else {
      failed++;
      errors.push(res.error);
    }
    if (i < guestIds.length - 1) {
      await delay(WA_BROADCAST_DELAY_MS);
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "broadcast_whatsapp_event",
    entity: "wedding_events",
    entityId: eventSlug,
    metadata: { sent, failed, total: guestIds.length, onlyUnsent },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
  return { success: true, sent, failed, total: guestIds.length, errors };
}

export async function sendFamilyGroupInvitationAction(
  familyGroupId: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const { data: primary } = await adminClient
    .from("guests")
    .select("id")
    .eq("family_group_id", familyGroupId)
    .eq("is_family_primary", true)
    .eq("active", true)
    .is("deleted_at", null)
    .maybeSingle();

  if (!primary) {
    return { error: "No hay titular designado en este grupo familiar." };
  }

  const result = await sendInvitationEmailAction(primary.id);
  if ("error" in result) return result;

  await writeAuditLog({
    actorId: actor.id,
    action: "send_family_group_invitation",
    entity: "family_groups",
    entityId: familyGroupId,
    metadata: { primary_guest_id: primary.id },
  });

  revalidatePath("/admin/guests");
  return result;
}
