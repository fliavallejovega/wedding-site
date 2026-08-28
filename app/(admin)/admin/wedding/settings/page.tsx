import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { BudgetCategoriesManager } from "@/modules/wedding/components/settings/budget-categories-manager";
import type { WeddingBudgetCategory } from "@/types/database";

export const metadata = { title: "Ajustes — Wedding CMS" };

export default async function WeddingSettingsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: categories } = await supabase
    .from("wedding_budget_categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900 mb-1">Ajustes</h1>
      <p className="text-sm text-neutral-400 mb-8">Configura las opciones del módulo de bodas.</p>

      <div className="max-w-2xl space-y-8">
        <div className="bg-white rounded-xl border border-neutral-200 p-6">
          <BudgetCategoriesManager
            initialCategories={(categories ?? []) as WeddingBudgetCategory[]}
          />
        </div>
      </div>
    </div>
  );
}
