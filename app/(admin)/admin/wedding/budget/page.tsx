import { requireAdmin } from "@/lib/auth/session";
import { getBudgetCategories, getBudgetItems, getBudgetSummary, getBudgetByCategory } from "@/modules/wedding/queries/budget";
import { BudgetClient } from "@/modules/wedding/components/budget/budget-client";
import { BackfillButton } from "@/modules/wedding/components/budget/backfill-button";

export const metadata = { title: "Presupuesto — Boda" };

export default async function BudgetPage() {
  await requireAdmin();
  const [categories, items, summary, chartData] = await Promise.all([
    getBudgetCategories(),
    getBudgetItems(),
    getBudgetSummary(),
    getBudgetByCategory(),
  ]);

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Presupuesto</h1>
          <p className="text-sm text-neutral-500 mt-1">Control financiero de la boda.</p>
        </div>
        <BackfillButton />
      </div>
      <BudgetClient categories={categories} items={items} summary={summary} chartData={chartData} />
    </div>
  );
}
