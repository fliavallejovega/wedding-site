"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import {
  hexColorSchema,
  themeConfigSchema,
  stylePresetSchema,
} from "@/lib/validations/theme";

export type ActionResult = { error: string } | { success: true };

const BOOLEAN_KEYS = [
  "gallery_enabled",
  "moderation_enabled",
  "public_gallery_enabled",
  "gallery_public_uploads_enabled",
  "music_enabled",
  "luxury_hub_pwa_enabled",
] as const;

const TEXT_KEYS = [
  "site_title",
  "couple_names",
  "wedding_date",
  "ceremony_time",
  "gallery_title",
  "gallery_subtitle",
] as const;

const settingsSchema = z.object({
  // General
  site_title: z.string().min(1, "Site title is required"),
  couple_names: z.string(),
  wedding_date: z.string(),
  ceremony_time: z.string(),
  // Gallery toggles
  gallery_enabled: z.coerce.boolean(),
  moderation_enabled: z.coerce.boolean(),
  public_gallery_enabled: z.coerce.boolean(),
  gallery_public_uploads_enabled: z.coerce.boolean(),
  luxury_hub_pwa_enabled: z.coerce.boolean(),
  // Gallery labels
  gallery_title: z.string(),
  gallery_subtitle: z.string(),
  // Appearance
  invitation_style_preset: stylePresetSchema,
  primary_color: hexColorSchema,
  secondary_color: hexColorSchema,
  accent_color: hexColorSchema,
  background_color: hexColorSchema,
  divider_color: hexColorSchema,
  music_enabled: z.coerce.boolean(),
  // Per-template JSON (validated as string-serialised ThemeConfig)
  invitation_a_theme_config: z.string().refine(
    (val) => {
      try {
        const r = themeConfigSchema.safeParse(JSON.parse(val || "{}"));
        return r.success;
      } catch {
        return false;
      }
    },
    { message: "Invalid JSON or unknown keys in invitation_a_theme_config" }
  ),
  invitation_b_theme_config: z.string().refine(
    (val) => {
      try {
        const r = themeConfigSchema.safeParse(JSON.parse(val || "{}"));
        return r.success;
      } catch {
        return false;
      }
    },
    { message: "Invalid JSON or unknown keys in invitation_b_theme_config" }
  ),
});

const ALL_BOOLEAN_KEYS = BOOLEAN_KEYS as readonly string[];

/**
 * Focused action to persist just the invitation style preset. Used by the
 * design-style picker in the content editor (avoids the full settings schema).
 */
export async function updateStylePresetAction(
  preset: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = stylePresetSchema.safeParse(preset);
  if (!parsed.success) {
    return { error: "Estilo de invitación no válido" };
  }

  const { error } = await adminClient.from("site_settings").upsert(
    {
      key: "invitation_style_preset",
      value: parsed.data,
      updated_by: actor.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_settings",
    entity: "site_settings",
    metadata: { invitation_style_preset: parsed.data },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/content/[typeSlug]", "page");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateSettingsAction(
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const rawData: Record<string, unknown> = {};

  for (const key of TEXT_KEYS) {
    rawData[key] = formData.get(key);
  }
  for (const key of BOOLEAN_KEYS) {
    rawData[key] = formData.get(key) === "true";
  }

  // Appearance — color fields
  for (const key of [
    "primary_color",
    "secondary_color",
    "accent_color",
    "background_color",
    "divider_color",
  ] as const) {
    rawData[key] = formData.get(key) ?? "";
  }
  rawData["invitation_style_preset"] =
    formData.get("invitation_style_preset") ?? "modern_luxury";

  // Per-template JSON — store as compact JSON string after re-parsing
  for (const key of [
    "invitation_a_theme_config",
    "invitation_b_theme_config",
  ] as const) {
    const raw = (formData.get(key) as string) ?? "{}";
    try {
      // Re-serialise to compact/normalised JSON
      rawData[key] = JSON.stringify(JSON.parse(raw || "{}"));
    } catch {
      rawData[key] = "{}";
    }
  }

  const parsed = settingsSchema.safeParse(rawData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const upserts = Object.entries(parsed.data).map(([key, value]) => ({
    key,
    value: ALL_BOOLEAN_KEYS.includes(key)
      ? String(value)
      : String(value ?? ""),
    updated_by: actor.id,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await adminClient
    .from("site_settings")
    .upsert(upserts, { onConflict: "key" });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update_settings",
    entity: "site_settings",
    metadata: parsed.data as Record<string, unknown>,
  });

  revalidatePath("/admin/settings");
  revalidatePath("/invite");
  revalidatePath("/", "layout");
  return { success: true };
}
