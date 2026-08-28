import { createClient } from "@/lib/supabase/server";
import type { WeddingVendor } from "@/types/database";
import { getPaymentLedger, round2 } from "@/modules/wedding/queries/payments";

export interface VendorBudgetItem {
  id: string;
  name: string;
  estimated_budget: number;
  final_cost: number | null;
  amount_paid: number;
  payment_status: string;
}

export async function getVendors(): Promise<WeddingVendor[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_vendors")
    .select("*")
    .order("name");
  if (error) throw error;
  return (data ?? []) as WeddingVendor[];
}

export async function getBudgetItemsByVendor(): Promise<Record<string, VendorBudgetItem[]>> {
  const supabase = await createClient();
  const [{ data }, ledger] = await Promise.all([
    supabase
      .from("wedding_budget_items")
      .select("id, name, estimated_budget, final_cost, payment_status, vendor_id")
      .not("vendor_id", "is", null),
    getPaymentLedger(),
  ]);

  const result: Record<string, VendorBudgetItem[]> = {};
  for (const item of (data ?? [])) {
    if (!item.vendor_id) continue;
    if (!result[item.vendor_id]) result[item.vendor_id] = [];
    result[item.vendor_id].push({
      id: item.id,
      name: item.name,
      estimated_budget: item.estimated_budget ?? 0,
      final_cost: item.final_cost ?? null,
      // From the ledger, so a vendor's chip agrees with the budget table.
      amount_paid: round2(ledger.paidByItem.get(item.id) ?? 0),
      payment_status: item.payment_status,
    });
  }
  return result;
}

export async function getVendorStats() {
  const vendors = await getVendors();
  return {
    total: vendors.length,
    pendingContract: vendors.filter((v) => v.contract_status === "pending" || v.contract_status === "sent").length,
    signed: vendors.filter((v) => v.contract_status === "signed").length,
    pendingPayment: vendors.filter((v) => v.payment_status === "not_started" || v.payment_status === "partial").length,
    overdue: vendors.filter((v) => v.payment_status === "overdue").length,
    totalContracted: vendors.reduce((s, v) => s + (v.total_contract_amount ?? 0), 0),
    totalPaid: vendors.reduce((s, v) => s + (v.amount_paid ?? 0), 0),
  };
}
