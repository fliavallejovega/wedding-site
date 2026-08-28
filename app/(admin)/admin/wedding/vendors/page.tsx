import { requireAdmin } from "@/lib/auth/session";
import { getVendors, getVendorStats, getBudgetItemsByVendor } from "@/modules/wedding/queries/vendors";
import { VendorsClient } from "@/modules/wedding/components/vendors/vendors-client";

export const metadata = { title: "Proveedores — Boda" };

export default async function VendorsPage() {
  await requireAdmin();
  const [vendors, stats, budgetItemsByVendor] = await Promise.all([
    getVendors(),
    getVendorStats(),
    getBudgetItemsByVendor(),
  ]);
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Proveedores</h1>
        <p className="text-sm text-neutral-500 mt-1">Directorio de proveedores, contratos y pagos.</p>
      </div>
      <VendorsClient vendors={vendors} stats={stats} budgetItemsByVendor={budgetItemsByVendor} />
    </div>
  );
}
