import { createClient } from "@/lib/supabase/server";
import type { WeddingPurchase } from "@/types/database";

export interface PurchaseWithBudgetItem extends WeddingPurchase {
  budget_item: { id: string; name: string } | null;
}

export async function getPurchases(): Promise<PurchaseWithBudgetItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_purchases")
    .select("*, budget_item:wedding_budget_items(id, name)")
    .order("budget_item_id", { ascending: true, nullsFirst: false })
    .order("priority", { ascending: false })
    .order("needed_by", { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as unknown as PurchaseWithBudgetItem[];
}

export async function getPurchaseStats() {
  const items = await getPurchases();
  const today = new Date().toISOString().slice(0, 10);
  return {
    total: items.length,
    needed: items.filter((i) => i.status === "needed").length,
    purchased: items.filter((i) => i.status === "purchased" || i.status === "delivered").length,
    critical: items.filter((i) => i.priority === "critical" && i.status !== "purchased" && i.status !== "delivered").length,
    overdue: items.filter((i) => i.needed_by && i.needed_by < today && i.status !== "purchased" && i.status !== "delivered" && i.status !== "cancelled").length,
    totalEstimated: items.reduce((s, i) => s + (i.estimated_cost ?? 0), 0),
    totalFinal: items.reduce((s, i) => s + (i.final_cost ?? i.estimated_cost ?? 0), 0),
  };
}
