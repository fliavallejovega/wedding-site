"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";
import { recomputeBudgetItemPaid, round2 } from "@/server/wedding/budget-paid";

export type ActionResult = { error: string } | { success: true };

// ─── Category mapping ─────────────────────────────────────────────────────────
// Maps budget category names (wedding_budget_categories.name) to the vendor
// category values used in wedding_vendors.category.

const BUDGET_TO_VENDOR_CATEGORY: Record<string, string> = {
  "Ceremonia":              "Lugar Ceremonia",
  "Recepción":              "Lugar Recepción",
  "Comida y Bebida":        "Catering",
  "Pastel":                 "Pastelería",
  "Decoración":             "Decoración",
  "Flores":                 "Flores",
  "Fotografía":             "Fotografía",
  "Video":                  "Video",
  "Música Ceremonia":       "Música Ceremonia",
  "DJ / Rumba":             "DJ",
  "Vestido Novia":          "Vestido",
  "Traje Novio":            "Vestido",
  "Maquillaje y Peinado":   "Maquillaje",
  "Transporte":             "Transporte",
  "Coordinación":           "Coordinación",
  "Iglesia / Oficiante":    "Iglesia / Oficiante",
};

function mapBudgetCategoryToVendorCategory(categoryName: string | null | undefined): string {
  if (!categoryName) return "Otro";
  return BUDGET_TO_VENDOR_CATEGORY[categoryName] ?? "Otro";
}

// ─── Payment sync helper ──────────────────────────────────────────────────────
// The "Monto pagado" field on the budget form is a view onto the payment ledger,
// not an independent number. Raising it records the missing payment; it can never
// be lowered here, because lowering it would mean deleting a payment with a
// receipt attached — that has to be done explicitly in Pagos.
//
// After the delta insert we always recompute the cache from the ledger, so a
// typed-down value snaps back instead of silently contradicting the payments.

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function autoSyncPayment(
  supabase: SupabaseClient,
  budgetItemId: string,
  vendorId: string | null | undefined,
  totalPaid: number,
): Promise<void> {
  if (totalPaid > 0) {
    const { data: existing } = await supabase
      .from("wedding_payments")
      .select("amount")
      .eq("budget_item_id", budgetItemId);

    const existingSum = round2((existing ?? []).reduce((s, p) => s + Number(p.amount ?? 0), 0));
    const delta = round2(totalPaid - existingSum);
    if (delta > 0) {
      await supabase.from("wedding_payments").insert({
        budget_item_id: budgetItemId,
        vendor_id: vendorId ?? null,
        amount: delta,
        payment_date: new Date().toISOString().slice(0, 10),
        payment_method: "transfer",
        notes: "Sincronizado desde presupuesto",
      });
    }
  }

  await recomputeBudgetItemPaid(supabase, budgetItemId);
  revalidatePath("/admin/wedding/payments");
}

// ─── Schemas ──────────────────────────────────────────────────────────────────

const categorySchema = z.object({
  name:        z.string().min(1, "Nombre requerido"),
  description: z.string().optional(),
  color:       z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color inválido").optional().default("#6E7B63"),
  icon:        z.string().optional(),
  sort_order:  z.coerce.number().int().min(0).default(0),
});

const budgetItemSchema = z.object({
  category_id:      z.string().uuid().nullable().optional(),
  name:             z.string().min(1, "Nombre requerido"),
  description:      z.string().optional(),
  estimated_budget: z.coerce.number().min(0).default(0),
  final_cost:       z.coerce.number().min(0).nullable().optional(),
  amount_paid:      z.coerce.number().min(0).default(0),
  amount_to_raise:  z.coerce.number().min(0).default(0),
  payment_status:   z.enum(["not_started","partial","paid","overdue","cancelled"]).default("not_started"),
  priority:         z.enum(["low","medium","high","critical"]).default("medium"),
  vendor_id:        z.string().uuid().nullable().optional(),
  due_date:         z.string().optional().nullable(),
  notes:            z.string().optional(),
});

// ─── Category actions ─────────────────────────────────────────────────────────

export async function createCategoryAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_budget_categories").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_budget_categories", entityId: data?.id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/settings");
  return { success: true };
}

export async function updateCategoryAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_budget_categories").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_budget_categories", entityId: id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/settings");
  return { success: true };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_budget_categories").delete().eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_budget_categories", entityId: id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/settings");
  return { success: true };
}

// ─── Budget item actions ──────────────────────────────────────────────────────

export async function createBudgetItemAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = budgetItemSchema.safeParse({
    ...raw,
    category_id: raw.category_id || null,
    vendor_id:   raw.vendor_id || null,
    final_cost:  raw.final_cost === "" ? null : raw.final_cost,
    due_date:    raw.due_date === "" ? null : raw.due_date,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_budget_items").insert(parsed.data).select("id").single();
  if (error) return { error: error.message };

  // Auto-create a vendor stub if no vendor was supplied
  let effectiveVendorId: string | null = parsed.data.vendor_id ?? null;
  if (!parsed.data.vendor_id && data?.id) {
    // Resolve category name for mapping
    let vendorCategory = "Otro";
    if (parsed.data.category_id) {
      const { data: cat } = await supabase
        .from("wedding_budget_categories")
        .select("name")
        .eq("id", parsed.data.category_id)
        .single();
      vendorCategory = mapBudgetCategoryToVendorCategory(cat?.name);
    }

    const { data: newVendor } = await supabase
      .from("wedding_vendors")
      .insert({
        name: parsed.data.name,
        category: vendorCategory,
        total_contract_amount: parsed.data.estimated_budget ?? 0,
        payment_status: "not_started",
        contract_status: "pending",
        notes: `Creado automáticamente desde rubro de presupuesto.`,
      })
      .select("id")
      .single();
    if (newVendor?.id) {
      effectiveVendorId = newVendor.id;
      await supabase.from("wedding_budget_items").update({ vendor_id: newVendor.id }).eq("id", data.id);
      revalidatePath("/admin/wedding/vendors");
    }
  }

  // Sync amount_paid to payment history (always, so the cache is derived even at 0)
  if (data?.id) {
    await autoSyncPayment(supabase, data.id, effectiveVendorId, parsed.data.amount_paid ?? 0);
  }

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_budget_items", entityId: data?.id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function updateBudgetItemAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = budgetItemSchema.safeParse({
    ...raw,
    category_id: raw.category_id || null,
    vendor_id:   raw.vendor_id || null,
    final_cost:  raw.final_cost === "" ? null : raw.final_cost,
    due_date:    raw.due_date === "" ? null : raw.due_date,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_budget_items").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };

  // Sync amount_paid delta to payment history, then re-derive the cache from the
  // ledger so a hand-typed value can never end up contradicting the payments.
  await autoSyncPayment(supabase, id, parsed.data.vendor_id ?? null, parsed.data.amount_paid ?? 0);

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_budget_items", entityId: id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function deleteBudgetItemAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  // wedding_payments.budget_item_id is ON DELETE SET NULL, so deleting a rubro with
  // payments silently orphans them: the money keeps counting in "Total pagado" while
  // belonging to no rubro, and the totals stop reconciling. Refuse instead.
  const { count: paymentCount, error: countError } = await supabase
    .from("wedding_payments")
    .select("id", { count: "exact", head: true })
    .eq("budget_item_id", id);
  if (countError) return { error: countError.message };
  if ((paymentCount ?? 0) > 0) {
    return {
      error: `Este rubro tiene ${paymentCount} pago${(paymentCount ?? 0) === 1 ? "" : "s"} registrado${(paymentCount ?? 0) === 1 ? "" : "s"}. Reasígnalos o elimínalos en Pagos antes de borrar el rubro.`,
    };
  }

  const { error } = await supabase.from("wedding_budget_items").delete().eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_budget_items", entityId: id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}

export async function saveBudgetTargetAction(amount: number): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("site_settings").upsert(
    { key: "wedding_budget_total", value: String(amount), updated_by: actor.id },
    { onConflict: "key" }
  );
  if (error) return { error: error.message };
  revalidatePath("/admin/wedding/dashboard");
  revalidatePath("/admin/wedding/budget");
  return { success: true };
}

// ─── Backfill action ──────────────────────────────────────────────────────────
// One-shot sync: processes ALL existing budget items and creates missing vendors
// and/or payment records. Safe to run multiple times (delta-only inserts).

export type BackfillResult =
  | { error: string }
  | { success: true; paymentsCreated: number; vendorsCreated: number; categoriesFixed: number };

export async function backfillBudgetDataAction(): Promise<BackfillResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  type BackfillItem = {
    id: string;
    name: string;
    estimated_budget: number | null;
    amount_paid: number | null;
    vendor_id: string | null;
    category: { name: string } | null;
  };

  const { data: rawItems, error: itemsError } = await supabase
    .from("wedding_budget_items")
    .select("id, name, estimated_budget, amount_paid, vendor_id, category:wedding_budget_categories(name)");
  if (itemsError) return { error: itemsError.message };

  const items = (rawItems ?? []) as unknown as BackfillItem[];

  let paymentsCreated = 0;
  let vendorsCreated = 0;
  let categoriesFixed = 0;

  for (const item of items) {
    let vendorId: string | null = item.vendor_id ?? null;
    const categoryName = item.category?.name ?? null;
    const vendorCategory = mapBudgetCategoryToVendorCategory(categoryName);

    if (!vendorId) {
      // Create missing vendor with correct category
      const { data: newVendor } = await supabase
        .from("wedding_vendors")
        .insert({
          name: item.name,
          category: vendorCategory,
          total_contract_amount: item.estimated_budget ?? 0,
          payment_status: "not_started",
          contract_status: "pending",
          notes: "Creado automáticamente desde rubro de presupuesto.",
        })
        .select("id")
        .single();
      if (newVendor?.id) {
        vendorId = newVendor.id;
        await supabase.from("wedding_budget_items").update({ vendor_id: vendorId }).eq("id", item.id);
        vendorsCreated++;
      }
    } else if (vendorCategory !== "Otro") {
      // Fix existing auto-created vendors that still have "Otro" as category
      const { data: existingVendor } = await supabase
        .from("wedding_vendors")
        .select("category, notes")
        .eq("id", vendorId)
        .single();
      if (
        existingVendor?.category === "Otro" &&
        existingVendor?.notes?.includes("Creado automáticamente")
      ) {
        await supabase.from("wedding_vendors").update({ category: vendorCategory }).eq("id", vendorId);
        categoriesFixed++;
      }
    }

    // Sync amount_paid → payments (delta only), then re-derive the cache both ways.
    const paid = round2(Number(item.amount_paid ?? 0));
    if (paid > 0) {
      const { data: existing } = await supabase
        .from("wedding_payments")
        .select("amount")
        .eq("budget_item_id", item.id);
      const existingSum = round2((existing ?? []).reduce((s, p) => s + Number(p.amount ?? 0), 0));
      const delta = round2(paid - existingSum);
      if (delta > 0) {
        const { error: insertError } = await supabase.from("wedding_payments").insert({
          budget_item_id: item.id,
          vendor_id: vendorId,
          amount: delta,
          payment_date: new Date().toISOString().slice(0, 10),
          payment_method: "transfer",
          notes: "Backfill — sincronizado desde presupuesto",
        });
        if (!insertError) paymentsCreated++;
      }
    }
    await recomputeBudgetItemPaid(supabase, item.id);
  }

  await writeAuditLog({ actorId: actor.id, action: "backfill", entity: "wedding_budget_items", entityId: "all" });
  revalidatePath("/admin/wedding/payments");
  revalidatePath("/admin/wedding/vendors");
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true, paymentsCreated, vendorsCreated, categoriesFixed };
}

export async function markItemPaidAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();

  const { data: item, error: fetchError } = await supabase
    .from("wedding_budget_items").select("final_cost, estimated_budget, vendor_id").eq("id", id).single();
  if (fetchError) return { error: fetchError.message };

  const amount = round2(Number(item.final_cost ?? item.estimated_budget ?? 0));
  const { error } = await supabase.from("wedding_budget_items").update({
    payment_status: "paid",
    paid_at: new Date().toISOString().slice(0, 10),
  }).eq("id", id);
  if (error) return { error: error.message };

  // Records the missing payment, then recomputes amount_paid from the ledger — so if
  // the rubro already has MORE in payments than its cost, we don't quietly write the
  // lower figure and orphan the difference.
  await autoSyncPayment(supabase, id, item.vendor_id ?? null, amount);

  await writeAuditLog({ actorId: actor.id, action: "mark_paid", entity: "wedding_budget_items", entityId: id });
  revalidatePath("/admin/wedding/budget");
  revalidatePath("/admin/wedding/dashboard");
  return { success: true };
}
