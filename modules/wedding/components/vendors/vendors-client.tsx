"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Phone, Mail, Globe, AtSign, AlertTriangle } from "lucide-react";
import { StatusBadge } from "../shared/status-badge";
import { KpiCard } from "../shared/kpi-card";
import { EmptyState } from "../shared/empty-state";
import { createVendorAction, updateVendorAction, deleteVendorAction } from "@/modules/wedding/actions/vendors";
import type { WeddingVendor, VendorContractStatus, VendorPaymentStatus } from "@/types/database";
import type { VendorBudgetItem } from "@/modules/wedding/queries/vendors";
import { BookOpen } from "lucide-react";
import { Users, CreditCard, FileCheck } from "lucide-react";

function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

const VENDOR_CATEGORIES = [
  "Fotografía", "Video", "Catering", "Pastelería", "DJ", "Música Ceremonia",
  "Decoración", "Flores", "Coordinación", "Transporte", "Maquillaje", "Vestido",
  "Lugar Ceremonia", "Lugar Recepción", "Iglesia / Oficiante", "Otro",
];

interface VendorFormProps {
  initial?: Partial<WeddingVendor>;
  onClose: () => void;
  onSave: (formData: FormData, id?: string) => Promise<void>;
}

function VendorForm({ initial, onClose, onSave }: VendorFormProps) {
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
          <h3 className="text-sm font-semibold text-neutral-800">{initial?.id ? "Editar proveedor" : "Nuevo proveedor"}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 text-lg leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-neutral-600 mb-1">Nombre *</label>
              <input name="name" required defaultValue={initial?.name} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Categoría *</label>
              <select name="category" defaultValue={initial?.category ?? ""} className={inputCls} required>
                <option value="">Seleccionar…</option>
                {VENDOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Nombre de contacto</label>
              <input name="contact_name" defaultValue={initial?.contact_name ?? ""} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Teléfono</label>
              <input name="phone" type="tel" defaultValue={initial?.phone ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Email</label>
              <input name="email" type="email" defaultValue={initial?.email ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Website</label>
              <input name="website" defaultValue={initial?.website ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Instagram</label>
              <input name="instagram" defaultValue={initial?.instagram ?? ""} placeholder="@handle" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Estado del contrato</label>
              <select name="contract_status" defaultValue={initial?.contract_status ?? "pending"} className={inputCls}>
                <option value="pending">Pendiente</option>
                <option value="sent">Enviado</option>
                <option value="signed">Firmado</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Estado de pago</label>
              <select name="payment_status" defaultValue={initial?.payment_status ?? "not_started"} className={inputCls}>
                <option value="not_started">Sin iniciar</option>
                <option value="partial">Parcial</option>
                <option value="paid">Pagado</option>
                <option value="overdue">Vencido</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Valor del contrato</label>
              <input name="total_contract_amount" type="number" min="0" step="0.01" defaultValue={initial?.total_contract_amount ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Monto pagado</label>
              <input name="amount_paid" type="number" min="0" step="0.01" defaultValue={initial?.amount_paid ?? 0} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Próximo pago</label>
              <input name="next_payment_due" type="date" defaultValue={initial?.next_payment_due ?? ""} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Hora llegada (día de boda)</label>
              <input name="arrival_time" type="time" defaultValue={initial?.arrival_time ?? ""} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Contacto día de la boda</label>
            <input name="event_day_contact" defaultValue={initial?.event_day_contact ?? ""} className={inputCls} />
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

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  not_started: "Sin pago",
  partial: "Parcial",
  paid: "Pagado",
  overdue: "Vencido",
  cancelled: "Cancelado",
};

interface Props {
  vendors: WeddingVendor[];
  stats: { total: number; pendingContract: number; signed: number; pendingPayment: number; overdue: number; totalContracted: number; totalPaid: number };
  budgetItemsByVendor?: Record<string, VendorBudgetItem[]>;
}

export function VendorsClient({ vendors, stats, budgetItemsByVendor = {} }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editVendor, setEditVendor] = useState<WeddingVendor | null>(null);
  const [filterContract, setFilterContract] = useState<VendorContractStatus | "all">("all");
  const [filterPayment, setFilterPayment] = useState<VendorPaymentStatus | "all">("all");
  const [isPending, startTransition] = useTransition();

  async function handleSave(fd: FormData, id?: string) {
    const result = id ? await updateVendorAction(id, fd) : await createVendorAction(fd);
    if ("error" in result) toast.error(result.error);
    else toast.success(id ? "Proveedor actualizado." : "Proveedor creado.");
  }

  function handleDelete(id: string) {
    if (!confirm("¿Eliminar este proveedor?")) return;
    startTransition(async () => {
      const result = await deleteVendorAction(id);
      if ("error" in result) toast.error(result.error);
      else toast.success("Proveedor eliminado.");
    });
  }

  const filtered = vendors.filter((v) => {
    if (filterContract !== "all" && v.contract_status !== filterContract) return false;
    if (filterPayment !== "all" && v.payment_status !== filterPayment) return false;
    return true;
  });

  const selCls = "h-8 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Proveedores activos" value={stats.total} icon={Users} />
        <KpiCard label="Contratos firmados" value={stats.signed} icon={FileCheck} variant="success" />
        <KpiCard label="Contratos pendientes" value={stats.pendingContract} icon={AlertTriangle} variant={stats.pendingContract > 0 ? "warning" : "default"} />
        <KpiCard label="Pagos vencidos" value={stats.overdue} icon={CreditCard} variant={stats.overdue > 0 ? "danger" : "default"} />
      </div>

      <div className="bg-white rounded-xl border border-neutral-200">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-800">Proveedores ({filtered.length})</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <select value={filterContract} onChange={(e) => setFilterContract(e.target.value as VendorContractStatus | "all")} className={selCls}>
              <option value="all">Todos los contratos</option>
              <option value="pending">Pendiente</option>
              <option value="sent">Enviado</option>
              <option value="signed">Firmado</option>
              <option value="cancelled">Cancelado</option>
            </select>
            <select value={filterPayment} onChange={(e) => setFilterPayment(e.target.value as VendorPaymentStatus | "all")} className={selCls}>
              <option value="all">Todos los pagos</option>
              <option value="not_started">Sin iniciar</option>
              <option value="partial">Parcial</option>
              <option value="paid">Pagado</option>
              <option value="overdue">Vencido</option>
            </select>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-700"
            >
              <Plus className="h-3.5 w-3.5" /> Nuevo proveedor
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Users} title="Sin proveedores" description="Agrega tu primer proveedor con el botón de arriba." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {filtered.map((v) => (
              <div key={v.id} className="px-5 py-4 hover:bg-neutral-50 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-neutral-800">{v.name}</span>
                    <span className="text-xs text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-full">{v.category}</span>
                    <StatusBadge status={v.contract_status} size="xs" />
                    <StatusBadge status={v.payment_status} size="xs" />
                    {v.payment_status === "overdue" && <AlertTriangle className="h-3.5 w-3.5 text-red-500" />}
                  </div>
                  {v.contact_name && <p className="text-xs text-neutral-500">{v.contact_name}</p>}
                  <div className="flex items-center gap-3 flex-wrap">
                    {v.phone && (
                      <a href={`tel:${v.phone}`} className="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-700">
                        <Phone className="h-3 w-3" /> {v.phone}
                      </a>
                    )}
                    {v.phone && (
                      <a href={`https://wa.me/${v.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="text-xs text-emerald-600 hover:underline">WhatsApp</a>
                    )}
                    {v.email && (
                      <a href={`mailto:${v.email}`} className="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-700">
                        <Mail className="h-3 w-3" /> {v.email}
                      </a>
                    )}
                    {v.website && (
                      <a href={v.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-700">
                        <Globe className="h-3 w-3" /> Web
                      </a>
                    )}
                    {v.instagram && (
                      <a href={`https://instagram.com/${v.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-700">
                        <AtSign className="h-3 w-3" /> {v.instagram}
                      </a>
                    )}
                  </div>
                  {v.total_contract_amount != null && (
                    <p className="text-xs text-neutral-500">
                      Contrato: <strong>{fmt(v.total_contract_amount)}</strong> · Pagado: <strong className="text-emerald-700">{fmt(v.amount_paid)}</strong>
                      {v.next_payment_due && <> · Próximo pago: <strong>{v.next_payment_due}</strong></>}
                    </p>
                  )}
                  {(budgetItemsByVendor[v.id] ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {(budgetItemsByVendor[v.id] ?? []).map((item) => {
                        // Driven by the numbers, not the status flag, so a rubro marked
                        // "paid" that still owes money doesn't read as settled.
                        const remaining = (item.final_cost ?? item.estimated_budget) - item.amount_paid;
                        const isPaid = remaining <= 0;
                        return (
                          <span key={item.id} className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full border border-neutral-200 bg-neutral-50 text-neutral-600">
                            <BookOpen className="h-2.5 w-2.5 text-neutral-400" />
                            {item.name}
                            {!isPaid && remaining > 0 && (
                              <span className="text-orange-600 font-semibold ml-0.5">· {fmt(remaining)} pendiente</span>
                            )}
                            {isPaid && <span className="text-emerald-600 font-semibold ml-0.5">· pagado</span>}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setEditVendor(v)} className="p-1.5 rounded text-neutral-400 hover:text-blue-600 hover:bg-blue-50">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => handleDelete(v.id)} disabled={isPending} className="p-1.5 rounded text-neutral-400 hover:text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && <VendorForm onClose={() => setShowForm(false)} onSave={handleSave} />}
      {editVendor && <VendorForm initial={editVendor} onClose={() => setEditVendor(null)} onSave={handleSave} />}
    </div>
  );
}
