"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import {
  WHATSAPP_INVITATION_TEMPLATE,
  WHATSAPP_REQUIRED_TEMPLATE_VARIABLES,
} from "@/lib/wasender/invitation-message";
import {
  WHATSAPP_IMAGE_SETTING_KEY,
  WHATSAPP_TEMPLATE_SETTING_KEY,
  WHATSAPP_WEDDING_TIME_SETTING_KEY,
} from "@/lib/wasender/invitation-template-settings";

export type ActionResult = { error: string } | { success: true };

const templateSchema = z
  .string()
  .min(40, "El mensaje es demasiado corto.")
  .max(4000, "El mensaje es demasiado largo para WhatsApp.");

const weddingTimeSchema = z
  .string()
  .max(80, "La hora es demasiado larga.");

const imageUrlSchema = z.union([
  z.literal(""),
  z.string().url("La URL de la imagen no es válida.").max(2000),
]);

function validateRequiredPlaceholders(template: string): string | null {
  const required = WHATSAPP_REQUIRED_TEMPLATE_VARIABLES.map((v) => v.key);
  for (const key of required) {
    if (!template.includes(`{{${key}}}`)) {
      return `Falta la variable {{${key}}} en la plantilla.`;
    }
  }
  return null;
}

export async function saveWhatsAppInvitationTemplateAction(
  template: string,
  weddingTime: string = "",
  imageUrl: string = ""
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = templateSchema.safeParse(template.trim());
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Plantilla inválida." };
  }

  const timeParsed = weddingTimeSchema.safeParse(weddingTime.trim());
  if (!timeParsed.success) {
    return { error: timeParsed.error.issues[0]?.message ?? "Hora inválida." };
  }

  const imageParsed = imageUrlSchema.safeParse(imageUrl.trim());
  if (!imageParsed.success) {
    return { error: imageParsed.error.issues[0]?.message ?? "Imagen inválida." };
  }

  const placeholderError = validateRequiredPlaceholders(parsed.data);
  if (placeholderError) return { error: placeholderError };

  const rows = [
    { key: WHATSAPP_TEMPLATE_SETTING_KEY, value: parsed.data },
    { key: WHATSAPP_WEDDING_TIME_SETTING_KEY, value: timeParsed.data },
    { key: WHATSAPP_IMAGE_SETTING_KEY, value: imageParsed.data },
  ];

  const { error } = await adminClient.from("site_settings").upsert(rows, { onConflict: "key" });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_whatsapp_invitation_template",
    entity: "site_settings",
    entityId: WHATSAPP_TEMPLATE_SETTING_KEY,
  });

  revalidatePath("/admin/whatsapp");
  return { success: true };
}

export async function resetWhatsAppInvitationTemplateAction(): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("site_settings")
    .delete()
    .in("key", [
      WHATSAPP_TEMPLATE_SETTING_KEY,
      WHATSAPP_WEDDING_TIME_SETTING_KEY,
      WHATSAPP_IMAGE_SETTING_KEY,
    ]);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "reset_whatsapp_invitation_template",
    entity: "site_settings",
    entityId: WHATSAPP_TEMPLATE_SETTING_KEY,
    metadata: { restored: WHATSAPP_INVITATION_TEMPLATE.slice(0, 80) },
  });

  revalidatePath("/admin/whatsapp");
  return { success: true };
}
