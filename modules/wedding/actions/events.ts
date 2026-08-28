"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const eventSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug: minúsculas, números y guiones"),
  name: z.string().min(1, "Nombre requerido"),
  description: z.string().optional(),
  event_type: z.string().min(1).default("other"),
  event_date: z.string().optional(),
  venue_name: z.string().optional(),
  venue_address: z.string().optional(),
  venue_latitude: z.coerce.number().optional().nullable(),
  venue_longitude: z.coerce.number().optional().nullable(),
  sort_order: z.coerce.number().int().min(0).default(0),
  is_active: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

function cleanEventRaw(raw: Record<string, FormDataEntryValue>) {
  return {
    ...raw,
    event_date: raw.event_date === "" ? undefined : raw.event_date,
    venue_latitude: raw.venue_latitude === "" ? null : raw.venue_latitude,
    venue_longitude: raw.venue_longitude === "" ? null : raw.venue_longitude,
    description: raw.description === "" ? undefined : raw.description,
    venue_name: raw.venue_name === "" ? undefined : raw.venue_name,
    venue_address: raw.venue_address === "" ? undefined : raw.venue_address,
  };
}

export async function createWeddingEventAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = eventSchema.safeParse(cleanEventRaw(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_events")
    .insert({
      ...parsed.data,
      is_primary: false,
      is_active: parsed.data.is_active ?? true,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "create",
    entity: "wedding_events",
    entityId: data?.id,
  });
  revalidatePath("/admin/wedding/events");
  return { success: true };
}

export async function updateWeddingEventAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = eventSchema.safeParse(cleanEventRaw(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("wedding_events")
    .update({
      slug: parsed.data.slug,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      event_type: parsed.data.event_type,
      event_date: parsed.data.event_date ?? null,
      venue_name: parsed.data.venue_name ?? null,
      venue_address: parsed.data.venue_address ?? null,
      venue_latitude: parsed.data.venue_latitude ?? null,
      venue_longitude: parsed.data.venue_longitude ?? null,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active ?? true,
    })
    .eq("id", id);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update",
    entity: "wedding_events",
    entityId: id,
  });
  revalidatePath("/admin/wedding/events");
  return { success: true };
}

export async function setPrimaryWeddingEventAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  const { error: clearError } = await supabase
    .from("wedding_events")
    .update({ is_primary: false })
    .neq("id", id);

  if (clearError) return { error: clearError.message };

  const { error } = await supabase
    .from("wedding_events")
    .update({ is_primary: true })
    .eq("id", id);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "update",
    entity: "wedding_events",
    entityId: id,
    metadata: { set_primary: true },
  });
  revalidatePath("/admin/wedding/events");
  return { success: true };
}
