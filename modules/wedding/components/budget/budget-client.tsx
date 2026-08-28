"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2, Check, ChevronDown, ChevronUp, Filter } from "lucide-react";
import { StatusBadge } from "../shared/status-badge";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import {
  createBudgetItemAction,
  updateBudgetItemAction,
  deleteBudgetItemAction,
  markItemPaidAction,
} from "@/modules/wedding/actions/budget";
import type {
  WeddingBudgetCategory, WeddingBudgetItem, BudgetPaymentStatus, TaskPriority,
} from "@/types/database";
import type { BudgetItemWithCategory, BudgetSummary } from "@/modules/wedding/queries/budget";
import { DollarSign, TrendingUp, CreditCard, AlertCircle } from "lucide-react";

const BudgetCharts = dynamic(() => import("./budget-charts"), { ssr: false });

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Cents are shown everywhere: rounding to whole dollars made rows visibly fail to
// add up to their own footer total.
function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function pct(n: number) {
  return `${Math.min(n, 999)}%`;
}

// ─── Item form ────────────────────────────────────────────────────────────────

interface ItemFormProps {
  categories: WeddingBudgetCategory[];
  initial?: Partial<WeddingBudgetItem>;
  onClose: () => void;
  onSave: (formData: FormData, id?: string) => Promise<void>;
}

function ItemForm({ categories, initial, onClose, onSave }: ItemFormProps) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await onSave(fd, initial?.id);
      onClose();
    });
  }

  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">{initial?.id ? "Editar gasto" : "Nuevo gasto"}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Nombre *</label>
            <input name="name" required defaultValue={initial?.name} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Categoría</label>
              <select name="category_id" defaultValue={initial?.category_id ?? ""} className={inputCls}>
                <option value="">Sin categoría</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Prioridad</label>
              <select name="priority" defaultValue={initial?.priority ?? "medium"} className={inputCls}>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Presupuesto estimado</label>
              <input name="estimated_budget" type="number" min="0" step="0.01" defaultValue={initial?.estimated_budget ?? 0} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Costo final</label>
              <input name="final_cost" type="number" min="0" step="0.01" defaultValue={initial?.final_cost ?? ""} placeholder="Opcional" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Monto pagado</label>
              <input name="amount_paid" type="number" min="0" step="0.01" defaultValue={initial?.amount_paid ?? 0} className={inputCls} />
              <p className="mt-1 text-[10px] text-neutral-400">
                Subirlo registra el pago faltante. Para bajarlo, edita o elimina el pago en Pagos.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Estado de pago</label>
              <select name="payment_status" defaultValue={initial?.payment_status ?? "not_started"} className={inputCls}>
                <option value="not_started">Sin iniciar</option>
                <option value="partial">Parcial</option>
                <option value="paid">Pagado</option>
                <option value="overdue">Vencido</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Fecha límite de pago</label>
            <input name="due_date" type="date" defaultValue={initial?.due_date ?? ""} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Notas</label>
            <textarea name="notes" rows={2} defaultValue={initial?.notes ?? ""} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
              Cancelar
            </button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  categories: WeddingBudgetCategory[];
  items: BudgetItemWithCategory[];
  summary: BudgetSummary;
  chartData: { category: string; color: string; estimated: number; final: number; paid: number }[];
}

export function BudgetClient({ categories, items, summary, chartData }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<WeddingBudgetItem | null>(null);
  const [filterStatus, setFilterStatus] = useState<BudgetPaymentStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [showCharts, setShowCharts] = useState(true);
  const [isPending, startTransition] = useTransition();

  async function handleSave(formData: FormData, id?: string) {
    const action = id ? updateBudgetItemAction(id, formData) : createBudgetItemAction(formData);
    const result = await action;
    if ("error" in result) toast.error(result.error);
    else toast.success(id ? "Gasto actualizado." : "Gasto creado.");
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar este gasto?")) return;
    startTransition(async () => {
      const result = await deleteBudgetItemAction(id);
      if ("error" in result) toast.error(result.error);
      else toast.success("Gasto eliminado.");
    });
  }

  function handleMarkPaid(id: string) {
    startTransition(async () => {
      const result = await markItemPaidAction(id);
      if ("error" in result) toast.error(result.error);
      else toast.success("Marcado como pagado.");
    });
  }

  const filtered = items.filter((i) => {
    if (filterStatus !== "all" && i.payment_status !== filterStatus) return false;
    if (filterPriority !== "all" && i.priority !== filterPriority) return false;
    if (filterCategory !== "all" && (i.category_id ?? "none") !== filterCategory) return false;
    return true;
  });

  const overBudgetItems = items.filter((i) => i.final_cost != null && i.final_cost > i.estimated_budget);
  const overpaidItems = items.filter((i) => i.overpaid > 0);

  // Footer figures derive from the same per-item values as each row, so the columns
  // always add up to their own totals.
  const totals = filtered.reduce(
    (acc, i) => ({
      estimated: round2(acc.estimated + Number(i.estimated_budget ?? 0)),
      final: round2(acc.final + i.cost),
      paid: round2(acc.paid + i.paid),
      pending: round2(acc.pending + i.pending),
      overpaid: round2(acc.overpaid + i.overpaid),
    }),
    { estimated: 0, final: 0, paid: 0, pending: 0, overpaid: 0 }
  );

  const selCls = "h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-neutral-400";

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Presupuesto estimado" value={fmt(summary.totalEstimated)} icon={DollarSign} />
        <KpiCard label="Gasto final acumulado" value={fmt(summary.totalFinal)} icon={TrendingUp}
          variant={summary.overBudget > 0 ? "warning" : "default"} sub={summary.overBudget > 0 ? `+${fmt(summary.overBudget)} sobre presupuesto` : undefined} />
        <KpiCard label="Total pagado" value={fmt(summary.totalPaid)} icon={CreditCard} variant="success"
          sub={
            summary.totalUnlinkedPaid > 0
              ? `${fmt(summary.totalPaidOnItems)} en rubros + ${fmt(summary.totalUnlinkedPaid)} sin rubro`
              : `${pct(summary.percentPaid)} del gasto final`
          } />
        <KpiCard label="Pendiente por pagar" value={fmt(summary.totalRemaining)} icon={AlertCircle}
          variant={summary.totalRemaining > 0 ? "warning" : "success"}
          sub={`${fmt(summary.totalFinal)} − ${fmt(summary.totalPaidOnItems)} pagado en rubros${
            summary.totalOverpaid > 0 ? ` + ${fmt(summary.totalOverpaid)} sobrepagado` : ""
          }`} />
      </div>

      {/* Reconciliation notices — money that the columns above cannot show on their own */}
      {(summary.totalOverpaid > 0 || summary.totalUnlinkedPaid > 0 || summary.outOfSyncCount > 0) && (
        <div className="space-y-2">
          {summary.totalOverpaid > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>{fmt(summary.totalOverpaid)} sobrepagado</strong> en{" "}
              {overpaidItems.length} {overpaidItems.length === 1 ? "rubro" : "rubros"}: se pagó más que
              su costo. La columna «Restante» no puede mostrarlo porque nunca baja de {fmt(0)}, así que
              «Pendiente por pagar» ={" "}
              {fmt(summary.totalFinal)} − {fmt(summary.totalPaidOnItems)} + {fmt(summary.totalOverpaid)} ={" "}
              {fmt(summary.totalRemaining)}.
            </div>
          )}
          {summary.totalUnlinkedPaid > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>{fmt(summary.totalUnlinkedPaid)}</strong> en{" "}
              {summary.unlinkedPaymentCount}{" "}
              {summary.unlinkedPaymentCount === 1 ? "pago" : "pagos"} sin rubro asignado. Cuenta en
              «Total pagado» pero no en ningún rubro, por eso la tabla suma menos. Asígnalo a un rubro
              en <span className="font-medium">Pagos</span> para que cuadre.
            </div>
          )}
          {summary.outOfSyncCount > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>
                {summary.outOfSyncCount}{" "}
                {summary.outOfSyncCount === 1 ? "rubro tiene" : "rubros tienen"}
              </strong>{" "}
              el campo «Monto pagado» desincronizado de sus pagos registrados (marcados con ⚠ abajo).
              Las cifras mostradas usan los pagos registrados. Usa{" "}
              <span className="font-medium">Sincronizar pagos</span> en Pagos para corregir el campo.
            </div>
          )}
        </div>
      )}

      {overBudgetItems.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <strong>{overBudgetItems.length} {overBudgetItems.length === 1 ? "rubro excede" : "rubros exceden"}</strong> el presupuesto estimado.
        </div>
      )}

      {/* Charts toggle */}
      <div>
        <button
          onClick={() => setShowCharts((v) => !v)}
          className="flex items-center gap-2 text-xs font-medium text-neutral-500 hover:text-neutral-800"
        >
          {showCharts ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {showCharts ? "Ocultar gráficas" : "Ver gráficas"}
        </button>
        {showCharts && chartData.length > 0 && <BudgetCharts data={chartData} summary={summary} />}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">Gastos ({filtered.length})</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-3.5 w-3.5 text-neutral-400" />
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className={selCls}>
              <option value="all">Todas las categorías</option>
              <option value="none">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as BudgetPaymentStatus | "all")} className={selCls}>
              <option value="all">Todos los estados</option>
              <option value="not_started">Sin iniciar</option>
              <option value="partial">Parcial</option>
              <option value="paid">Pagado</option>
              <option value="overdue">Vencido</option>
            </select>
            <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | "all")} className={selCls}>
              <option value="all">Todas las prioridades</option>
              <option value="critical">Crítica</option>
              <option value="high">Alta</option>
              <option value="medium">Media</option>
              <option value="low">Baja</option>
            </select>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
            >
              <Plus className="h-3.5 w-3.5" /> Nuevo gasto
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Sin gastos" description="Agrega tu primer gasto con el botón Nuevo gasto." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-neutral-100 bg-neutral-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Nombre</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Categoría</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Estimado</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Final</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Pagado</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Restante</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Prioridad</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {filtered.map((item) => {
                  const cost = item.cost;
                  const over = item.final_cost != null && item.final_cost > item.estimated_budget;
                  const under =
                    item.final_cost != null && item.final_cost < item.estimated_budget;
                  const remaining = item.pending;
                  return (
                    <tr key={item.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3 font-medium text-neutral-800">
                        {item.name}
                        {item.outOfSync && (
                          <span
                            className="ml-1.5 text-amber-600"
                            title={`El campo «Monto pagado» dice ${fmt(item.amount_paid)}, pero los pagos registrados suman ${fmt(item.paid)}. Se muestra el valor de los pagos.`}
                          >
                            ⚠
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-500 text-xs">{item.category?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-neutral-600">{fmt(item.estimated_budget)}</td>
                      <td
                        className={`px-4 py-3 text-right tabular-nums font-medium ${
                          over ? "text-red-600" : under ? "text-emerald-700" : "text-neutral-800"
                        }`}
                      >
                        <span className="inline-flex items-center justify-end gap-0.5">
                          {fmt(cost)}
                          {over && <span className="text-[10px] text-red-400 leading-none">▲</span>}
                          {under && (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{fmt(item.paid)}</td>
                      <td
                        className={`px-4 py-3 text-right tabular-nums text-xs font-medium ${
                          remaining > 0 ? "text-amber-700" : "text-neutral-400"
                        }`}
                      >
                        {fmt(remaining)}
                        {item.overpaid > 0 && (
                          <span
                            className="ml-1 text-[10px] font-semibold text-amber-600"
                            title={`Pagado ${fmt(item.paid)} sobre un costo de ${fmt(cost)}.`}
                          >
                            +{fmt(item.overpaid)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={item.payment_status} size="xs" /></td>
                      <td className="px-4 py-3"><StatusBadge status={item.priority} size="xs" /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          {item.payment_status !== "paid" && (
                            <button
                              onClick={() => handleMarkPaid(item.id)}
                              disabled={isPending}
                              title="Marcar pagado"
                              className="p-1 rounded text-neutral-400 hover:text-emerald-600 hover:bg-emerald-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => setEditItem(item)}
                            className="p-1 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            disabled={isPending}
                            className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-neutral-200 bg-neutral-50">
                <tr>
                  <td colSpan={2} className="px-4 py-3 text-xs font-semibold text-neutral-700">Totales ({filtered.length})</td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">{fmt(totals.estimated)}</td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">{fmt(totals.final)}</td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-emerald-700">{fmt(totals.paid)}</td>
                  <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-amber-800">
                    {fmt(totals.pending)}
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {showForm && (
        <ItemForm categories={categories} onClose={() => setShowForm(false)} onSave={handleSave} />
      )}
      {editItem && (
        <ItemForm categories={categories} initial={editItem} onClose={() => setEditItem(null)} onSave={handleSave} />
      )}
    </div>
  );
}
