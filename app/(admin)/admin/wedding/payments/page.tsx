import { requireAdmin } from "@/lib/auth/session";
import { getPayments, getPaymentLedger } from "@/modules/wedding/queries/payments";
import { getBudgetItems } from "@/modules/wedding/queries/budget";
import { getVendors } from "@/modules/wedding/queries/vendors";
import { PaymentsClient } from "@/modules/wedding/components/payments/payments-client";
import { BackfillButton } from "@/modules/wedding/components/budget/backfill-button";
import { SyncBudgetPaymentsButton } from "@/modules/wedding/components/payments/sync-budget-payments-button";

export const metadata = { title: "Pagos — Boda" };

export default async function PaymentsPage() {
  await requireAdmin();
  const [payments, ledger, budgetData, vendors] = await Promise.all([
    getPayments(),
    getPaymentLedger(),
    getBudgetItems(),
    getVendors(),
  ]);

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Pagos</h1>
          <p className="text-sm text-neutral-500 mt-1">Historial de pagos y comprobantes.</p>
        </div>
        <div className="flex items-center gap-2">
          <SyncBudgetPaymentsButton />
          <BackfillButton />
        </div>
      </div>
      <PaymentsClient
        payments={payments}
        budgetItems={budgetData}
        vendors={vendors}
        totalPaid={ledger.total}
        count={payments.length}
        unlinkedTotal={ledger.unlinkedTotal}
        unlinkedCount={ledger.unlinkedCount}
      />
    </div>
  );
}
