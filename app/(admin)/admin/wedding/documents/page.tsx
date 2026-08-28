import { requireAdmin } from "@/lib/auth/session";
import { getDocuments } from "@/modules/wedding/queries/documents";
import { getVendors } from "@/modules/wedding/queries/vendors";
import { getBudgetItems } from "@/modules/wedding/queries/budget";
import { DocumentsClient } from "@/modules/wedding/components/documents/documents-client";

export const metadata = { title: "Documentos — Boda" };

export default async function DocumentsPage() {
  await requireAdmin();
  const [documents, vendors, budgetItems] = await Promise.all([
    getDocuments(), getVendors(), getBudgetItems(),
  ]);
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Documentos</h1>
        <p className="text-sm text-neutral-500 mt-1">Contratos, cotizaciones, facturas y comprobantes.</p>
      </div>
      <DocumentsClient documents={documents} vendors={vendors} budgetItems={budgetItems} />
    </div>
  );
}
