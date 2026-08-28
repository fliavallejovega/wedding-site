"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const purchaseSchema = z.object({
  budget_item_id:     z.string().uuid().nullable().optional(),
  name:               z.string().min(1, "Nombre requerido"),
  description:        z.string().optional(),
  category:           z.string().default("other"),
  estimated_cost:     z.coerce.number().nullable().optional(),
  final_cost:         z.coerce.number().nullable().optional(),
  quantity:           z.coerce.number().int().min(1).default(1),
  purchased_quantity: z.coerce.number().int().min(0).default(0),
  status:             z.enum(["needed","quoted","ordered","purchased","delivered","cancelled"]).default("needed"),
  priority:           z.enum(["low","medium","high","critical"]).default("medium"),
  needed_by:          z.string().nullable().optional(),
  store_name:         z.string().optional(),
  store_url:          z.string().optional(),
  responsible_person: z.string().optional(),
  notes:              z.string().optional(),
});

function clean(raw: Record<string, FormDataEntryValue>) {
  return {
    ...raw,
    budget_item_id: raw.budget_item_id || null,
    estimated_cost: raw.estimated_cost === "" ? null : raw.estimated_cost,
    final_cost:     raw.final_cost === "" ? null : raw.final_cost,
    needed_by:      raw.needed_by === "" ? null : raw.needed_by,
  };
}

export async function createPurchaseAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = purchaseSchema.safeParse(clean(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_purchases").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_purchases", entityId: data?.id });
  revalidatePath("/admin/wedding/purchases");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updatePurchaseAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = purchaseSchema.safeParse(clean(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_purchases").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_purchases", entityId: id });
  revalidatePath("/admin/wedding/purchases");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updatePurchaseStatusAction(id: string, status: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  let purchasedQty: number | undefined;
  if (status === "purchased" || status === "delivered") {
    const { data } = await supabase.from("wedding_purchases").select("quantity").eq("id", id).single();
    if (data) purchasedQty = data.quantity;
  }

  const { error } = await supabase.from("wedding_purchases").update({
    status: status as "needed" | "quoted" | "ordered" | "purchased" | "delivered" | "cancelled",
    ...(purchasedQty !== undefined ? { purchased_quantity: purchasedQty } : {}),
  }).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "status_change", entity: "wedding_purchases", entityId: id, metadata: { status } });
  revalidatePath("/admin/wedding/purchases");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function deletePurchaseAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_purchases").delete().eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_purchases", entityId: id });
  revalidatePath("/admin/wedding/purchases");
  return { success: true };
}
