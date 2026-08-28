import { createClient } from "@/lib/supabase/server";
import type { WeddingPayment } from "@/types/database";

export interface PaymentWithRelations extends WeddingPayment {
  budget_item: { name: string } | null;
  vendor: { name: string } | null;
}

export async function getPayments(): Promise<PaymentWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_payments")
    .select(`*, budget_item:wedding_budget_items(name), vendor:wedding_vendors(name)`)
    .order("payment_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as PaymentWithRelations[];
}

export interface PaymentLedger {
  /** Sum of payments per budget_item_id. Only items with at least one payment appear. */
  paidByItem: Map<string, number>;
  /** Sum of every payment (linked + unlinked). Matches the payments page total. */
  total: number;
  /** Sum of payments attributable to a budget item. */
  linkedTotal: number;
  /**
   * Sum of payments with no budget_item_id. These are real money out, but they
   * cannot be attributed to any rubro — so they must never be folded into
   * per-item math. Surfaced separately instead of silently inflating totals.
   */
  unlinkedTotal: number;
  unlinkedCount: number;
}

/**
 * The payment ledger is the single source of truth for "how much has been paid".
 * `wedding_budget_items.amount_paid` is only a denormalized cache of this and can
 * drift (manual edits to the budget form, payments orphaned by item deletion via
 * `on delete set null`), so every displayed figure derives from here instead.
 */
export async function getPaymentLedger(): Promise<PaymentLedger> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_payments")
    .select("budget_item_id, amount");
  if (error) throw error;

  const paidByItem = new Map<string, number>();
  let total = 0;
  let unlinkedTotal = 0;
  let unlinkedCount = 0;

  for (const row of data ?? []) {
    const amount = Number(row.amount ?? 0);
    total += amount;
    if (row.budget_item_id) {
      paidByItem.set(row.budget_item_id, (paidByItem.get(row.budget_item_id) ?? 0) + amount);
    } else {
      unlinkedTotal += amount;
      unlinkedCount++;
    }
  }

  return {
    paidByItem,
    total: round2(total),
    linkedTotal: round2(total - unlinkedTotal),
    unlinkedTotal: round2(unlinkedTotal),
    unlinkedCount,
  };
}

export async function getPaymentTotals() {
  const payments = await getPayments();
  const total = payments.reduce((s, p) => s + Number(p.amount ?? 0), 0);
  const byMethod: Record<string, number> = {};
  for (const p of payments) {
    byMethod[p.payment_method] = round2((byMethod[p.payment_method] ?? 0) + Number(p.amount ?? 0));
  }
  return { total: round2(total), count: payments.length, byMethod };
}

/** Money is stored as numeric(12,2); keep float accumulation from leaking cents. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
