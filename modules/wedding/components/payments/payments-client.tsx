"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Receipt, ExternalLink, AlertTriangle, Pencil } from "lucide-react";
import {
  createPaymentAction,
  deletePaymentAction,
  updatePaymentAction,
} from "@/modules/wedding/actions/payments";
import type { WeddingVendor } from "@/types/database";
import type { PaymentWithRelations } from "@/modules/wedding/queries/payments";
import type { BudgetItemWithCategory } from "@/modules/wedding/queries/budget";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import { CreditCard, DollarSign } from "lucide-react";

function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);
}

function fmtDate(d: string) {
  return new Date(d + "T12:00:00").toLocaleDateString("es-PA", { day: "numeric", month: "short", year: "numeric" });
}

interface PaymentFormProps {
  budgetItems: BudgetItemWithCategory[];
  vendors: WeddingVendor[];
  onClose: () => void;
  onSave: (formData: FormData) => Promise<void>;
  preselectedItemId?: string;
  prefilledAmount?: number;
  preselectedVendorId?: string;
  payment?: PaymentWithRelations;
}

function PaymentForm({
  budgetItems,
  vendors,
  onClose,
  onSave,
  preselectedItemId,
  prefilledAmount,
  preselectedVendorId,
  payment,
}: PaymentFormProps) {
  const [isPending, startTransition] = useTransition();
  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";
  const isEditing = Boolean(payment);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await onSave(fd);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">
            {isEditing ? "Editar pago" : "Registrar pago"}
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Monto *</label>
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                defaultValue={payment?.amount ?? prefilledAmount ?? ""}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Fecha *</label>
              <input
                name="payment_date"
                type="date"
                required
                defaultValue={payment?.payment_date ?? new Date().toISOString().slice(0, 10)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Método de pago</label>
            <select
              name="payment_method"
              defaultValue={payment?.payment_method ?? "transfer"}
              className={inputCls}
            >
              <option value="transfer">Transferencia</option>
              <option value="cash">Efectivo</option>
              <option value="card">Tarjeta</option>
              <option value="check">Cheque</option>
              <option value="other">Otro</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Gasto / Rubro</label>
            <select
              name="budget_item_id"
              defaultValue={payment?.budget_item_id ?? preselectedItemId ?? ""}
              className={inputCls}
            >
              <option value="">Sin vincular</option>
              {budgetItems.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Proveedor</label>
            <select
              name="vendor_id"
              defaultValue={payment?.vendor_id ?? preselectedVendorId ?? ""}
              className={inputCls}
            >
              <option value="">Sin vincular</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Número de referencia</label>
            <input
              name="reference_number"
              defaultValue={payment?.reference_number ?? ""}
              className={inputCls}
              placeholder="Opcional"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Comprobante (PDF / imagen)</label>
            {payment?.receipt_url ? (
              <p className="mb-2 text-xs text-neutral-500">
                Comprobante actual:{" "}
                <a
                  href={payment.receipt_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  Ver archivo
                </a>
                . Sube uno nuevo solo si quieres reemplazarlo.
              </p>
            ) : null}
            <input name="receipt_file" type="file" accept="image/*,.pdf" className="w-full text-sm text-neutral-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-neutral-100 file:text-neutral-700 file:text-xs hover:file:bg-neutral-200" />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Notas</label>
            <textarea name="notes" rows={2} defaultValue={payment?.notes ?? ""} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancelar</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Guardando…" : isEditing ? "Guardar cambios" : "Registrar pago"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props {
  payments: PaymentWithRelations[];
  budgetItems: BudgetItemWithCategory[];
  vendors: WeddingVendor[];
  totalPaid: number;
  count: number;
  unlinkedTotal: number;
  unlinkedCount: number;
}

interface PendingFormState {
  itemId: string;
  vendorId?: string;
  amount: number;
}

export function PaymentsClient({ payments, budgetItems, vendors, totalPaid, count, unlinkedTotal, unlinkedCount }: Props) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editingPayment, setEditingPayment] = useState<PaymentWithRelations | null>(null);
  const [pendingForm, setPendingForm] = useState<PendingFormState | null>(null);
  const [isPending, startTransition] = useTransition();

  // Driven by the numbers, not by payment_status: an item flagged "paid" that still
  // owes money has to show up here, and a "partial" one that is fully covered must not.
  const pendingItems = budgetItems.filter((b) => b.payment_status !== "cancelled" && b.pending > 0);
  const totalPending = pendingItems.reduce((s, b) => s + b.pending, 0);

  async function handleSave(fd: FormData) {
    const result = await createPaymentAction(fd);
    if ("error" in result) toast.error(result.error);
    else {
      toast.success("Pago registrado.");
      router.refresh();
    }
  }

  async function handleUpdate(paymentId: string, fd: FormData) {
    const result = await updatePaymentAction(paymentId, fd);
    if ("error" in result) toast.error(result.error);
    else {
      toast.success("Pago actualizado.");
      router.refresh();
    }
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar este pago?")) return;
    startTransition(async () => {
      const result = await deletePaymentAction(id);
      if ("error" in result) toast.error(result.error);
      else {
        toast.success("Pago eliminado.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KpiCard
          label="Total pagado"
          value={fmt(totalPaid)}
          icon={DollarSign}
          variant="success"
          sub={
            unlinkedTotal > 0
              ? `${fmt(totalPaid - unlinkedTotal)} en rubros + ${fmt(unlinkedTotal)} sin rubro`
              : undefined
          }
        />
        <KpiCard label="Pagos registrados" value={count} icon={CreditCard} />
        <KpiCard label="Promedio por pago" value={count > 0 ? fmt(totalPaid / count) : fmt(0)} icon={Receipt} />
      </div>

      {unlinkedCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>
            {unlinkedCount} {unlinkedCount === 1 ? "pago" : "pagos"} por {fmt(unlinkedTotal)}
          </strong>{" "}
          sin rubro asignado (columna «Gasto» en «—»). Suman en «Total pagado» pero no en ningún rubro
          del presupuesto, así que las cifras de Presupuesto quedan más bajas. Edita cada pago y
          asígnale su rubro para que todo cuadre.
        </div>
      )}

      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">Historial de pagos</h2>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
          >
            <Plus className="h-3.5 w-3.5" /> Registrar pago
          </button>
        </div>

        {payments.length === 0 ? (
          <EmptyState icon={CreditCard} title="Sin pagos registrados" description="Registra el primer pago de la boda." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-neutral-100 bg-neutral-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Fecha</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Monto</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Método</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Gasto</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Proveedor</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Referencia</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Notas</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 text-neutral-600 text-xs">{fmtDate(p.payment_date)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">{fmt(p.amount)}</td>
                    <td className="px-4 py-3 text-neutral-500 text-xs capitalize">{p.payment_method}</td>
                    <td className="px-4 py-3 text-neutral-600 text-xs">{p.budget_item?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-neutral-600 text-xs">{p.vendor?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-neutral-400 text-xs">{p.reference_number?.trim() || "—"}</td>
                    <td className="max-w-[12rem] px-4 py-3 text-neutral-600 text-xs">
                      {p.notes?.trim() ? (
                        <span className="line-clamp-2" title={p.notes.trim()}>{p.notes.trim()}</span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        {p.receipt_url && (
                          <a href={p.receipt_url} target="_blank" rel="noopener noreferrer"
                            className="p-1 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingPayment(p)}
                          disabled={isPending}
                          className="p-1 rounded text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
                          aria-label="Editar pago"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => handleDelete(p.id)} disabled={isPending}
                          className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending budget commitments */}
      {pendingItems.length > 0 && (
        <div className="bg-white rounded-xl border border-orange-200">
          <div className="px-5 py-4 border-b border-orange-100 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            <h2 className="text-sm font-semibold text-neutral-800">Compromisos pendientes del presupuesto</h2>
            <span className="ml-auto text-xs text-orange-600 font-medium bg-orange-50 px-2 py-0.5 rounded-full">{pendingItems.length} rubro{pendingItems.length !== 1 ? "s" : ""}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-neutral-100 bg-neutral-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Rubro</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Estimado</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Costo final</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Pagado</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Pendiente</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Vence</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {pendingItems.map((b) => {
                  const remaining = b.pending;
                  const isOverdue = b.payment_status === "overdue";
                  return (
                    <tr key={b.id} className={`hover:bg-neutral-50 ${isOverdue ? "bg-red-50/40" : ""}`}>
                      <td className="px-4 py-3 font-medium text-neutral-800 text-xs">{b.name}</td>
                      <td className="px-4 py-3 text-right text-neutral-500 text-xs tabular-nums">{fmt(b.estimated_budget ?? 0)}</td>
                      <td className="px-4 py-3 text-right text-neutral-700 text-xs tabular-nums">{b.final_cost != null ? fmt(b.final_cost) : "—"}</td>
                      <td className="px-4 py-3 text-right text-emerald-700 font-semibold text-xs tabular-nums">{fmt(b.paid)}</td>
                      <td className={`px-4 py-3 text-right font-bold text-xs tabular-nums ${isOverdue ? "text-red-600" : "text-orange-600"}`}>{fmt(remaining)}</td>
                      <td className={`px-4 py-3 text-xs ${isOverdue ? "text-red-600 font-semibold" : "text-neutral-400"}`}>
                        {b.due_date ? new Date(b.due_date + "T12:00:00").toLocaleDateString("es-PA", { day: "numeric", month: "short" }) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setPendingForm({ itemId: b.id, vendorId: b.vendor_id ?? undefined, amount: remaining })}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-neutral-900 text-white hover:bg-neutral-700"
                        >
                          <Plus className="h-3 w-3" /> Pagar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-neutral-200 bg-neutral-50">
                <tr>
                  <td colSpan={4} className="px-4 py-2 text-xs font-semibold text-neutral-600">Total pendiente</td>
                  <td className="px-4 py-2 text-right text-xs font-bold text-orange-700 tabular-nums">
                    {fmt(totalPending)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {showForm && (
        <PaymentForm budgetItems={budgetItems} vendors={vendors} onClose={() => setShowForm(false)} onSave={handleSave} />
      )}
      {editingPayment && (
        <PaymentForm
          budgetItems={budgetItems}
          vendors={vendors}
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
          onSave={async (fd) => {
            await handleUpdate(editingPayment.id, fd);
            setEditingPayment(null);
          }}
        />
      )}
      {pendingForm && (
        <PaymentForm
          budgetItems={budgetItems}
          vendors={vendors}
          preselectedItemId={pendingForm.itemId}
          preselectedVendorId={pendingForm.vendorId}
          prefilledAmount={pendingForm.amount}
          onClose={() => setPendingForm(null)}
          onSave={async (fd) => { await handleSave(fd); setPendingForm(null); }}
        />
      )}
    </div>
  );
}
