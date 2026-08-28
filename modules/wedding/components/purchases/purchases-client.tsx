"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ChevronRight, AlertTriangle } from "lucide-react";
import { StatusBadge } from "../shared/status-badge";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import {
  createPurchaseAction, updatePurchaseAction,
  updatePurchaseStatusAction, deletePurchaseAction,
} from "@/modules/wedding/actions/purchases";
import type { WeddingPurchase, WeddingBudgetItem, PurchaseStatus, TaskPriority } from "@/types/database";
import type { PurchaseWithBudgetItem } from "@/modules/wedding/queries/purchases";
import { ShoppingCart, DollarSign, BookOpen } from "lucide-react";

const STATUSES: PurchaseStatus[] = ["needed","quoted","ordered","purchased","delivered","cancelled"];
const STATUS_LABELS: Record<PurchaseStatus, string> = {
  needed: "Necesario", quoted: "Cotizado", ordered: "Pedido",
  purchased: "Comprado", delivered: "Entregado", cancelled: "Cancelado",
};

const PURCHASE_CATEGORIES = [
  "Decoración","Papelería","Vestimenta","Accesorios","Recuerdos",
  "Comida/Bebida","Técnica/Sonido","Rumba","Ceremonia","Emergencia","Otro",
];

function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

interface PurchaseFormProps {
  initial?: Partial<WeddingPurchase>;
  budgetItems: Pick<WeddingBudgetItem, "id" | "name">[];
  onClose: () => void;
  onSave: (fd: FormData, id?: string) => Promise<void>;
}

function PurchaseForm({ initial, budgetItems, onClose, onSave }: PurchaseFormProps) {
  const [isPending, startTransition] = useTransition();
  const inputCls = "w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400";

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => { await onSave(fd, initial?.id); onClose(); });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100">
          <h3 className="text-sm font-semibold text-neutral-800">{initial?.id ? "Editar compra" : "Nueva compra"}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Rubro del presupuesto — required */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Rubro del presupuesto <span className="text-red-500">*</span>
            </label>
            <select name="budget_item_id" required defaultValue={initial?.budget_item_id ?? ""} className={inputCls}>
              <option value="" disabled>Seleccionar rubro…</option>
              {budgetItems.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <p className="text-[10px] text-neutral-400 mt-1">Cada compra debe vincularse a un gasto del presupuesto.</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Nombre *</label>
            <input name="name" required defaultValue={initial?.name} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Categoría</label>
              <select name="category" defaultValue={initial?.category ?? "Otro"} className={inputCls}>
                {PURCHASE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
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
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Estado</label>
              <select name="status" defaultValue={initial?.status ?? "needed"} className={inputCls}>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Cantidad</label>
              <input name="quantity" type="number" min="1" defaultValue={initial?.quantity ?? 1} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Costo estimado</label>
              <input name="estimated_cost" type="number" min="0" step="0.01" defaultValue={initial?.estimated_cost ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Costo final</label>
              <input name="final_cost" type="number" min="0" step="0.01" defaultValue={initial?.final_cost ?? ""} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Tienda</label>
              <input name="store_name" defaultValue={initial?.store_name ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Necesario para</label>
              <input name="needed_by" type="date" defaultValue={initial?.needed_by ?? ""} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Responsable</label>
            <input name="responsible_person" defaultValue={initial?.responsible_person ?? ""} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Notas</label>
            <textarea name="notes" rows={2} defaultValue={initial?.notes ?? ""} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Cancelar</button>
            <button type="submit" disabled={isPending} className="px-4 py-2 rounded-lg text-sm bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50">
              {isPending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface Props {
  purchases: PurchaseWithBudgetItem[];
  budgetItems: Pick<WeddingBudgetItem, "id" | "name">[];
  stats: { total: number; needed: number; purchased: number; critical: number; overdue: number; totalEstimated: number; totalFinal: number };
}

export function PurchasesClient({ purchases, budgetItems, stats }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState<WeddingPurchase | null>(null);
  const [activeStatus, setActiveStatus] = useState<PurchaseStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<TaskPriority | "all">("all");
  const [isPending, startTransition] = useTransition();

  async function handleSave(fd: FormData, id?: string) {
    const result = id ? await updatePurchaseAction(id, fd) : await createPurchaseAction(fd);
    if ("error" in result) toast.error(result.error); else toast.success(id ? "Compra actualizada." : "Compra creada.");
  }

  function handleStatusChange(id: string, status: string) {
    startTransition(async () => {
      const result = await updatePurchaseStatusAction(id, status);
      if ("error" in result) toast.error(result.error); else toast.success("Estado actualizado.");
    });
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta compra?")) return;
    startTransition(async () => {
      const result = await deletePurchaseAction(id);
      if ("error" in result) toast.error(result.error); else toast.success("Compra eliminada.");
    });
  }

  const filtered = purchases.filter((p) => {
    if (activeStatus !== "all" && p.status !== activeStatus) return false;
    if (filterPriority !== "all" && p.priority !== filterPriority) return false;
    return true;
  });

  // Group by budget item for display
  const grouped = filtered.reduce<{ label: string; itemId: string | null; rows: PurchaseWithBudgetItem[] }[]>((acc, p) => {
    const key = p.budget_item_id ?? "__none__";
    const label = p.budget_item?.name ?? "Sin rubro";
    const existing = acc.find((g) => g.itemId === key);
    if (existing) { existing.rows.push(p); }
    else { acc.push({ label, itemId: key, rows: [p] }); }
    return acc;
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total compras" value={stats.total} icon={ShoppingCart} />
        <KpiCard label="Pendientes" value={stats.needed} icon={ShoppingCart} variant={stats.needed > 0 ? "warning" : "default"} />
        <KpiCard label="Críticas" value={stats.critical} icon={AlertTriangle} variant={stats.critical > 0 ? "danger" : "default"} />
        <KpiCard label="Costo estimado total" value={new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(stats.totalEstimated)} icon={DollarSign} />
      </div>

      {stats.overdue > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <strong>{stats.overdue}</strong> {stats.overdue === 1 ? "compra tiene" : "compras tienen"} fecha vencida.
        </div>
      )}

      {/* Status filter tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {(["all", ...STATUSES] as (PurchaseStatus | "all")[]).map((s) => (
          <button
            key={s}
            onClick={() => setActiveStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              activeStatus === s ? "bg-neutral-900 text-white" : "bg-white border border-neutral-200 text-neutral-500 hover:bg-neutral-50"
            }`}
          >
            {s === "all" ? `Todos (${purchases.length})` : `${STATUS_LABELS[s]} (${purchases.filter((p) => p.status === s).length})`}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">{activeStatus === "all" ? "Todas las compras" : STATUS_LABELS[activeStatus]} ({filtered.length})</h2>
          <div className="flex items-center gap-2">
            <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | "all")} className="h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs focus:outline-none">
              <option value="all">Todas las prioridades</option>
              <option value="critical">Crítica</option>
              <option value="high">Alta</option>
              <option value="medium">Media</option>
              <option value="low">Baja</option>
            </select>
            <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700">
              <Plus className="h-3.5 w-3.5" /> Nueva compra
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="Sin compras" description="Agrega la primera compra pendiente." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-neutral-100 bg-neutral-50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Nombre</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Categoría</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Estado</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Prioridad</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Qty</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-neutral-500">Costo</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-neutral-500">Fecha límite</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {grouped.map((group) => (
                  <>
                    {/* Rubro header row */}
                    <tr key={`group-${group.itemId}`} className="bg-neutral-50 border-y border-neutral-100">
                      <td colSpan={8} className="px-4 py-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-600 uppercase tracking-wide">
                          <BookOpen className="h-3 w-3 text-neutral-400" />
                          {group.label}
                          <span className="font-normal text-neutral-400 normal-case tracking-normal">· {group.rows.length} compra{group.rows.length !== 1 ? "s" : ""}</span>
                        </span>
                      </td>
                    </tr>
                    {group.rows.map((item) => {
                      const overdue = item.needed_by && item.needed_by < today && item.status !== "purchased" && item.status !== "delivered" && item.status !== "cancelled";
                      return (
                        <tr key={item.id} className={`hover:bg-neutral-50 border-b border-neutral-50 ${overdue ? "bg-red-50/30" : ""}`}>
                          <td className="px-4 py-3 font-medium text-neutral-800">
                            {item.name}
                            {overdue && <AlertTriangle className="inline ml-1.5 h-3.5 w-3.5 text-red-500" />}
                          </td>
                          <td className="px-4 py-3 text-neutral-500 text-xs">{item.category}</td>
                          <td className="px-4 py-3">
                            <select
                              value={item.status}
                              onChange={(e) => handleStatusChange(item.id, e.target.value)}
                              disabled={isPending}
                              className="h-7 rounded border border-neutral-200 bg-white px-2 text-xs focus:outline-none"
                            >
                              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                            </select>
                          </td>
                          <td className="px-4 py-3"><StatusBadge status={item.priority} size="xs" /></td>
                          <td className="px-4 py-3 text-right tabular-nums text-neutral-600">{item.purchased_quantity}/{item.quantity}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{item.estimated_cost ? fmt(item.estimated_cost) : "—"}</td>
                          <td className={`px-4 py-3 text-xs ${overdue ? "text-red-600 font-medium" : "text-neutral-500"}`}>{item.needed_by ?? "—"}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1 justify-end">
                              <button onClick={() => setEditItem(item)} className="p-1 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50"><Pencil className="h-3.5 w-3.5" /></button>
                              <button onClick={() => handleDelete(item.id)} disabled={isPending} className="p-1 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && <PurchaseForm budgetItems={budgetItems} onClose={() => setShowForm(false)} onSave={handleSave} />}
      {editItem && <PurchaseForm initial={editItem} budgetItems={budgetItems} onClose={() => setEditItem(null)} onSave={handleSave} />}
    </div>
  );
}
