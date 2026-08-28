"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";
import { uploadToR2, extFromFilename } from "@/lib/r2/client";
import { recomputeBudgetItemPaid, paymentStatusFromPaid, round2 } from "@/server/wedding/budget-paid";

export type ActionResult = { error: string } | { success: true };
export type SyncBudgetPaymentsResult = { error: string } | { success: true; itemsUpdated: number };

const paymentSchema = z.object({
  budget_item_id:  z.string().uuid().nullable().optional(),
  vendor_id:       z.string().uuid().nullable().optional(),
  amount:          z.coerce.number().positive("El monto debe ser mayor a 0"),
  payment_date:    z.string().min(1, "Fecha requerida"),
  payment_method:  z.string().min(1, "Método requerido"),
  reference_number: z.string().optional(),
  notes:           z.string().optional(),
});

export async function createPaymentAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);

  const parsed = paymentSchema.safeParse({
    ...raw,
    budget_item_id: raw.budget_item_id || null,
    vendor_id:      raw.vendor_id || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  let receipt_url: string | null = null;
  let receipt_r2_key: string | null = null;

  // Handle optional receipt file upload
  const receiptFile = formData.get("receipt_file");
  if (receiptFile instanceof File && receiptFile.size > 0) {
    const buffer = Buffer.from(new Uint8Array(await receiptFile.arrayBuffer()));
    const ext = extFromFilename(receiptFile.name) || "pdf";
    const mimeType = receiptFile.type || "application/octet-stream";
    try {
      const result = await uploadToR2(buffer, mimeType, "media");
      receipt_url = result.url;
      receipt_r2_key = result.key;
    } catch (e) {
      return { error: "Error al subir comprobante." };
    }
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_payments").insert({
    ...parsed.data,
    receipt_url,
    receipt_r2_key,
    created_by: actor.id,
  }).select("id").single();
  if (error) return { error: error.message };

  // Recompute the cache from the ledger rather than incrementing it: adding to a
  // stale `amount_paid` carries the old drift forward forever.
  if (parsed.data.budget_item_id) {
    await recomputeBudgetItemPaid(supabase, parsed.data.budget_item_id);
  }

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_payments", entityId: data?.id, metadata: { amount: parsed.data.amount } });
  revalidatePath("/admin/wedding/payments");
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updatePaymentAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);

  const parsed = paymentSchema.safeParse({
    ...raw,
    budget_item_id: raw.budget_item_id || null,
    vendor_id: raw.vendor_id || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: existing, error: fetchError } = await supabase
    .from("wedding_payments")
    .select("id, budget_item_id, receipt_url, receipt_r2_key")
    .eq("id", id)
    .single();
  if (fetchError || !existing) return { error: "Pago no encontrado." };

  let receipt_url = existing.receipt_url;
  let receipt_r2_key = existing.receipt_r2_key;

  const receiptFile = formData.get("receipt_file");
  if (receiptFile instanceof File && receiptFile.size > 0) {
    const buffer = Buffer.from(new Uint8Array(await receiptFile.arrayBuffer()));
    const mimeType = receiptFile.type || "application/octet-stream";
    try {
      const result = await uploadToR2(buffer, mimeType, "media");
      receipt_url = result.url;
      receipt_r2_key = result.key;
    } catch {
      return { error: "Error al subir comprobante." };
    }
  }

  const { error } = await supabase
    .from("wedding_payments")
    .update({
      budget_item_id: parsed.data.budget_item_id ?? null,
      vendor_id: parsed.data.vendor_id ?? null,
      amount: parsed.data.amount,
      payment_date: parsed.data.payment_date,
      payment_method: parsed.data.payment_method,
      reference_number: parsed.data.reference_number?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
      receipt_url,
      receipt_r2_key,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  const itemsToSync = new Set<string>();
  if (existing.budget_item_id) itemsToSync.add(existing.budget_item_id);
  if (parsed.data.budget_item_id) itemsToSync.add(parsed.data.budget_item_id);
  for (const itemId of itemsToSync) {
    await recomputeBudgetItemPaid(supabase, itemId);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "update",
    entity: "wedding_payments",
    entityId: id,
    metadata: { amount: parsed.data.amount },
  });
  revalidatePath("/admin/wedding/payments");
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function deletePaymentAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  const { data: payment, error: fetchError } = await supabase
    .from("wedding_payments")
    .select("id, budget_item_id")
    .eq("id", id)
    .single();
  if (fetchError) return { error: fetchError.message };

  const { error } = await supabase.from("wedding_payments").delete().eq("id", id);
  if (error) return { error: error.message };

  if (payment.budget_item_id) {
    await recomputeBudgetItemPaid(supabase, payment.budget_item_id);
  }

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_payments", entityId: id });
  revalidatePath("/admin/wedding/payments");
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function syncBudgetAmountPaidFromPaymentsAction(): Promise<SyncBudgetPaymentsResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  const [{ data: items, error: itemsError }, { data: payments, error: paymentsError }] = await Promise.all([
    supabase
      .from("wedding_budget_items")
      .select("id, amount_paid, final_cost, estimated_budget, payment_status"),
    supabase
      .from("wedding_payments")
      .select("budget_item_id, amount")
      .not("budget_item_id", "is", null),
  ]);
  if (itemsError) return { error: itemsError.message };
  if (paymentsError) return { error: paymentsError.message };

  const paidByItem = new Map<string, number>();
  for (const payment of payments ?? []) {
    if (!payment.budget_item_id) continue;
    paidByItem.set(
      payment.budget_item_id,
      round2((paidByItem.get(payment.budget_item_id) ?? 0) + Number(payment.amount ?? 0)),
    );
  }

  let itemsUpdated = 0;
  for (const item of items ?? []) {
    const newPaid = round2(paidByItem.get(item.id) ?? 0);
    const total = Number(item.final_cost ?? item.estimated_budget ?? 0);
    // A cancelled rubro keeps its status, but its amount_paid still gets corrected.
    const newStatus =
      item.payment_status === "cancelled" ? "cancelled" : paymentStatusFromPaid(newPaid, total);
    if (round2(Number(item.amount_paid ?? 0)) === newPaid && item.payment_status === newStatus) continue;

    const { error } = await supabase
      .from("wedding_budget_items")
      .update({ amount_paid: newPaid, payment_status: newStatus })
      .eq("id", item.id);
    if (!error) itemsUpdated++;
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "sync",
    entity: "wedding_budget_items",
    entityId: "from_payments",
    metadata: { itemsUpdated },
  });
  revalidatePath("/admin/wedding/payments");
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true, itemsUpdated };
}
