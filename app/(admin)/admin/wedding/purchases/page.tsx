import { requireAdmin } from "@/lib/auth/session";
import { getPurchases, getPurchaseStats } from "@/modules/wedding/queries/purchases";
import { getBudgetItems } from "@/modules/wedding/queries/budget";
import { PurchasesClient } from "@/modules/wedding/components/purchases/purchases-client";

export const metadata = { title: "Compras — Boda" };

export default async function PurchasesPage() {
  await requireAdmin();
  const [purchases, stats, budgetItems] = await Promise.all([
    getPurchases(),
    getPurchaseStats(),
    getBudgetItems(),
  ]);
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Compras</h1>
        <p className="text-sm text-neutral-500 mt-1">Control de compras pendientes y adquisiciones.</p>
      </div>
      <PurchasesClient purchases={purchases} stats={stats} budgetItems={budgetItems} />
    </div>
  );
}
