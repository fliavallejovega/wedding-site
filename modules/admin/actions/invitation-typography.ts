"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { isInvitationFontSlug } from "@/lib/fonts/invitation-font-registry";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const fontSlugSchema = z
  .string()
  .refine((v) => isInvitationFontSlug(v), { message: "Fuente no válida." });

const typographySchema = z.object({
  display: fontSlugSchema.optional(),
  serif: fontSlugSchema.optional(),
  sans: fontSlugSchema.optional(),
});

const SETTING_KEYS = {
  display: "invitation_font_display",
  serif: "invitation_font_serif",
  sans: "invitation_font_sans",
} as const;

function revalidateInvitationTypographyPaths() {
  revalidatePath("/invite");
  revalidatePath("/invite/rsvp");
  revalidatePath("/admin/content");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/invitations/preview/invitation_type_a");
  revalidatePath("/admin/invitations/preview/invitation_type_b");
}

export async function updateInvitationTypographyAction(
  input: z.infer<typeof typographySchema>
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = typographySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const upserts: { key: string; value: string }[] = [];
  for (const role of ["display", "serif", "sans"] as const) {
    const value = parsed.data[role];
    if (value === undefined) continue;
    upserts.push({ key: SETTING_KEYS[role], value });
  }

  if (upserts.length === 0) return { success: true };

  const { error } = await adminClient
    .from("site_settings")
    .upsert(upserts, { onConflict: "key" });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_invitation_typography",
    entity: "site_settings",
    entityId: "invitation_typography",
    metadata: parsed.data,
  });

  revalidateInvitationTypographyPaths();
  return { success: true };
}
