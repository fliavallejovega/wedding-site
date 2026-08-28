import { createClient } from "@/lib/supabase/server";
import type { WeddingBudgetCategory, WeddingBudgetItem } from "@/types/database";
import { getPaymentLedger, round2 } from "@/modules/wedding/queries/payments";

export interface BudgetItemWithCategory extends WeddingBudgetItem {
  category: WeddingBudgetCategory | null;
  /** Cost used for every calculation: final_cost when known, else the estimate. */
  cost: number;
  /** Paid derived from the payment ledger — NOT the `amount_paid` cache. */
  paid: number;
  /** Still owed on this rubro (never negative). */
  pending: number;
  /** Paid above cost (never negative). Kept apart so clamping never hides money. */
  overpaid: number;
  /** True when the `amount_paid` cache disagrees with the ledger. */
  outOfSync: boolean;
}

export interface BudgetSummary {
  totalEstimated: number;
  totalFinal: number;
  /** Every payment recorded, linked or not. Matches /admin/wedding/payments. */
  totalPaid: number;
  /** Payments attributable to a rubro. This is what the table's "Pagado" column sums to. */
  totalPaidOnItems: number;
  /** Payments with no rubro assigned — real money out, not attributable. */
  totalUnlinkedPaid: number;
  unlinkedPaymentCount: number;
  /** Σ per-item pending. Identity: totalRemaining = totalFinal - totalPaidOnItems + totalOverpaid. */
  totalRemaining: number;
  /** Σ per-item overpayment. */
  totalOverpaid: number;
  totalToRaise: number;
  overBudget: number;
  percentExecuted: number;
  /** Share of the final cost actually covered, capped per rubro so overpayments can't inflate it. */
  percentPaid: number;
  /** Rubros whose `amount_paid` cache disagrees with the ledger. */
  outOfSyncCount: number;
  nextDueDate: string | null;
}

export async function getBudgetCategories(): Promise<WeddingBudgetCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_budget_categories")
    .select("*")
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as WeddingBudgetCategory[];
}

export async function getBudgetItems(): Promise<BudgetItemWithCategory[]> {
  const supabase = await createClient();
  const [{ data, error }, ledger] = await Promise.all([
    supabase
      .from("wedding_budget_items")
      .select(`*, category:wedding_budget_categories(*)`)
      .order("created_at"),
    getPaymentLedger(),
  ]);
  if (error) throw error;

  return (data ?? []).map((raw) => {
    const item = raw as unknown as WeddingBudgetItem & { category: WeddingBudgetCategory | null };
    const cost = round2(Number(item.final_cost ?? item.estimated_budget ?? 0));
    const paid = round2(ledger.paidByItem.get(item.id) ?? 0);
    return {
      ...item,
      cost,
      paid,
      pending: round2(Math.max(0, cost - paid)),
      overpaid: round2(Math.max(0, paid - cost)),
      outOfSync: Math.abs(round2(Number(item.amount_paid ?? 0) - paid)) > 0.009,
    };
  });
}

export async function getBudgetSummary(): Promise<BudgetSummary> {
  const [items, ledger] = await Promise.all([getBudgetItems(), getPaymentLedger()]);

  const totalEstimated = round2(items.reduce((s, i) => s + Number(i.estimated_budget ?? 0), 0));
  const totalFinal = round2(items.reduce((s, i) => s + i.cost, 0));
  const totalPaidOnItems = round2(items.reduce((s, i) => s + i.paid, 0));
  const totalRemaining = round2(items.reduce((s, i) => s + i.pending, 0));
  const totalOverpaid = round2(items.reduce((s, i) => s + i.overpaid, 0));
  const totalToRaise = round2(items.reduce((s, i) => s + Number(i.amount_to_raise ?? 0), 0));

  const overBudget = round2(Math.max(0, totalFinal - totalEstimated));
  const percentExecuted = totalEstimated > 0 ? Math.round((totalFinal / totalEstimated) * 100) : 0;
  // Coverage of the final cost, not raw paid/final: overpaying one rubro must not
  // make it look like another one is covered.
  const percentPaid = totalFinal > 0 ? Math.round(((totalFinal - totalRemaining) / totalFinal) * 100) : 0;

  const nextDue = items
    .filter((i) => i.due_date && i.payment_status !== "paid" && i.payment_status !== "cancelled")
    .sort((a, b) => (a.due_date! > b.due_date! ? 1 : -1))[0];

  return {
    totalEstimated,
    totalFinal,
    totalPaid: ledger.total,
    totalPaidOnItems,
    totalUnlinkedPaid: ledger.unlinkedTotal,
    unlinkedPaymentCount: ledger.unlinkedCount,
    totalRemaining,
    totalOverpaid,
    totalToRaise,
    overBudget,
    percentExecuted,
    percentPaid,
    outOfSyncCount: items.filter((i) => i.outOfSync).length,
    nextDueDate: nextDue?.due_date ?? null,
  };
}

export async function getBudgetByCategory(): Promise<
  { category: string; color: string; estimated: number; final: number; paid: number }[]
> {
  const items = await getBudgetItems();
  const map = new Map<string, { category: string; color: string; estimated: number; final: number; paid: number }>();

  for (const item of items) {
    const key = item.category_id ?? "sin_categoria";
    const label = item.category?.name ?? "Sin categoría";
    const color = item.category?.color ?? "#999";
    const existing = map.get(key) ?? { category: label, color, estimated: 0, final: 0, paid: 0 };
    existing.estimated = round2(existing.estimated + Number(item.estimated_budget ?? 0));
    existing.final = round2(existing.final + item.cost);
    existing.paid = round2(existing.paid + item.paid);
    map.set(key, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.final - a.final);
}
