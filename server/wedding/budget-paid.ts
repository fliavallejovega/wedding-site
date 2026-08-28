import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { BudgetPaymentStatus } from "@/types/database";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function paymentStatusFromPaid(paid: number, total: number): BudgetPaymentStatus {
  // `total <= 0` must not read as "paid": an item with no cost recorded yet has
  // nothing to have paid off. Without this, brand-new empty rubros show as paid.
  if (total <= 0) return paid > 0 ? "paid" : "not_started";
  return paid >= total ? "paid" : paid > 0 ? "partial" : "not_started";
}

/**
 * Recomputes `wedding_budget_items.amount_paid` (and its status) from the payment
 * ledger, which is the source of truth. Call this after ANY write that can change
 * either side, so the cache can never drift from the payments it summarizes.
 *
 * Returns the recomputed paid amount, or null when the item is missing/cancelled.
 */
export async function recomputeBudgetItemPaid(
  supabase: SupabaseClient,
  budgetItemId: string,
): Promise<number | null> {
  const [{ data: payments }, { data: item }] = await Promise.all([
    supabase.from("wedding_payments").select("amount").eq("budget_item_id", budgetItemId),
    supabase
      .from("wedding_budget_items")
      .select("final_cost, estimated_budget, payment_status")
      .eq("id", budgetItemId)
      .single(),
  ]);

  if (!item) return null;

  const paid = round2((payments ?? []).reduce((s, p) => s + Number(p.amount ?? 0), 0));
  const total = Number(item.final_cost ?? item.estimated_budget ?? 0);

  // `amount_paid` is always corrected. The status is only re-derived when it is
  // actually a function of the numbers: "cancelled" and "overdue" carry meaning the
  // ledger doesn't know about ("overdue" only clears once the rubro is fully paid).
  const update: { amount_paid: number; payment_status?: BudgetPaymentStatus } = { amount_paid: paid };
  const derived = paymentStatusFromPaid(paid, total);
  if (item.payment_status === "cancelled") {
    // keep
  } else if (item.payment_status === "overdue") {
    if (derived === "paid") update.payment_status = "paid";
  } else {
    update.payment_status = derived;
  }

  await supabase.from("wedding_budget_items").update(update).eq("id", budgetItemId);
  return paid;
}
