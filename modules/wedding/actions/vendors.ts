"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const vendorSchema = z.object({
  name:                 z.string().min(1, "Nombre requerido"),
  contact_name:         z.string().optional(),
  category:             z.string().min(1, "Categoría requerida"),
  phone:                z.string().optional(),
  email:                z.string().email().optional().or(z.literal("")),
  website:              z.string().optional(),
  instagram:            z.string().optional(),
  contract_status:      z.enum(["pending","sent","signed","cancelled"]).default("pending"),
  payment_status:       z.enum(["not_started","partial","paid","overdue"]).default("not_started"),
  total_contract_amount: z.coerce.number().nullable().optional(),
  amount_paid:          z.coerce.number().min(0).default(0),
  next_payment_due:     z.string().nullable().optional(),
  arrival_time:         z.string().nullable().optional(),
  event_day_contact:    z.string().optional(),
  notes:                z.string().optional(),
});

function cleanRaw(raw: Record<string, FormDataEntryValue>) {
  return {
    ...raw,
    total_contract_amount: raw.total_contract_amount === "" ? null : raw.total_contract_amount,
    next_payment_due:      raw.next_payment_due === "" ? null : raw.next_payment_due,
    arrival_time:          raw.arrival_time === "" ? null : raw.arrival_time,
    email:                 raw.email === "" ? undefined : raw.email,
  };
}

export async function createVendorAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = vendorSchema.safeParse(cleanRaw(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_vendors").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_vendors", entityId: data?.id });
  revalidatePath("/admin/wedding/vendors");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updateVendorAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = vendorSchema.safeParse(cleanRaw(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_vendors").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_vendors", entityId: id });
  revalidatePath("/admin/wedding/vendors");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function deleteVendorAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_vendors").delete().eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_vendors", entityId: id });
  revalidatePath("/admin/wedding/vendors");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}
