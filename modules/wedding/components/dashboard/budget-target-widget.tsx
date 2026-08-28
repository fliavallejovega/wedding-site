"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Check, X, Wallet, TrendingUp, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { saveBudgetTargetAction } from "@/modules/wedding/actions/budget";

function fmt(n: number) {
  return new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

interface Props {
  budgetTotal: number;       // available budget from setting
  totalEstimated: number;    // sum of estimated_budget items
  totalFinal: number;        // sum of final_cost (or estimated if null)
  totalPaid: number;         // every payment recorded (cash out)
  totalRemaining: number;    // Σ per-item pending — the one figure "por pagar" must use
}

export function BudgetTargetWidget({ budgetTotal, totalEstimated, totalFinal, totalPaid, totalRemaining }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(budgetTotal > 0 ? String(budgetTotal) : "");
  const [displayed, setDisplayed] = useState(budgetTotal);
  const [isPending, startTransition] = useTransition();

  const available = displayed;
  const remaining = available - totalFinal;           // cuánto queda libre
  const uncommitted = available - totalEstimated;     // aún sin asignar a rubros
  const initialRemaining = available - totalPaid;     // presupuesto inicial (actual) menos pagado
  const usedPct = available > 0 ? Math.min(Math.round((totalFinal / available) * 100), 999) : 0;
  const paidPct  = available > 0 ? Math.min(Math.round((totalPaid  / available) * 100), 999) : 0;

  function handleSave() {
    const n = parseFloat(value.replace(/[^0-9.]/g, ""));
    if (isNaN(n) || n < 0) { toast.error("Monto inválido."); return; }
    startTransition(async () => {
      const result = await saveBudgetTargetAction(n);
      if ("error" in result) { toast.error(result.error); return; }
      setDisplayed(n);
      setEditing(false);
      toast.success("Presupuesto disponible actualizado.");
    });
  }

  return (
    <div className="bg-white rounded-xl border border-neutral-200 p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Presupuesto disponible</p>
            {editing ? (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-sm text-neutral-500">$</span>
                <input
                  autoFocus
                  type="number"
                  min="0"
                  step="100"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
                  className="w-36 h-8 rounded-lg border border-neutral-300 px-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <button onClick={handleSave} disabled={isPending} className="p-1 rounded text-emerald-600 hover:bg-emerald-50">
                  <Check className="h-4 w-4" />
                </button>
                <button onClick={() => setEditing(false)} className="p-1 rounded text-neutral-400 hover:bg-neutral-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-2xl font-bold text-neutral-900 tabular-nums leading-none">
                  {displayed > 0 ? fmt(displayed) : <span className="text-neutral-300 text-base">Sin definir</span>}
                </span>
                <button onClick={() => { setValue(displayed > 0 ? String(displayed) : ""); setEditing(true); }} className="p-1 rounded text-neutral-300 hover:text-neutral-600 hover:bg-neutral-100">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {displayed > 0 ? (
        <>
          {/* Progress bar: estimated vs available */}
          <div className="space-y-2 mb-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-500">Comprometido (gasto final)</span>
                <span className={`font-semibold ${usedPct > 100 ? "text-red-600" : usedPct > 85 ? "text-orange-600" : "text-neutral-700"}`}>
                  {usedPct}% — {fmt(totalFinal)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                <div
                  className={`h-2.5 rounded-full transition-all ${usedPct > 100 ? "bg-red-500" : usedPct > 85 ? "bg-orange-400" : "bg-neutral-700"}`}
                  style={{ width: `${Math.min(usedPct, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-neutral-500">Pagado</span>
                <span className="font-semibold text-emerald-700">{paidPct}% — {fmt(totalPaid)}</span>
              </div>
              <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                <div className="h-2 rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(paidPct, 100)}%` }} />
              </div>
            </div>
          </div>

          {/* Four summary boxes */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
              <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-0.5">Estimado vs disponible</p>
              <div className="flex items-center gap-1.5">
                {uncommitted >= 0 ? (
                  <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-red-500 shrink-0" />
                )}
                <span className={`text-sm font-bold tabular-nums ${uncommitted >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {uncommitted >= 0 ? fmt(uncommitted) : `-${fmt(Math.abs(uncommitted))}`}
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 mt-0.5">
                {uncommitted >= 0 ? "sin asignar a rubros" : "excede el disponible"}
              </p>
            </div>

            <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
              <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-0.5">Saldo libre</p>
              <div className="flex items-center gap-1.5">
                {remaining >= 0 ? (
                  <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-red-500 shrink-0" />
                )}
                <span className={`text-sm font-bold tabular-nums ${remaining >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {remaining >= 0 ? fmt(remaining) : `-${fmt(Math.abs(remaining))}`}
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 mt-0.5">
                disponible − gasto final
              </p>
            </div>

            <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
              <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-0.5">Inicial restante</p>
              <div className="flex items-center gap-1.5">
                {initialRemaining >= 0 ? (
                  <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-red-500 shrink-0" />
                )}
                <span className={`text-sm font-bold tabular-nums ${initialRemaining >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {initialRemaining >= 0 ? fmt(initialRemaining) : `-${fmt(Math.abs(initialRemaining))}`}
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 mt-0.5">presupuesto inicial − pagado</p>
            </div>

            <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
              <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-0.5">Estimado total</p>
              <p className="text-sm font-bold tabular-nums text-neutral-700">{fmt(totalEstimated)}</p>
              <p className="text-[10px] text-neutral-400 mt-0.5">suma de rubros</p>
            </div>

            <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-3 py-2.5">
              <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wide mb-0.5">Por pagar</p>
              <p className={`text-sm font-bold tabular-nums ${totalRemaining > 0 ? "text-orange-600" : "text-emerald-700"}`}>
                {fmt(totalRemaining)}
              </p>
              <p className="text-[10px] text-neutral-400 mt-0.5">suma de lo pendiente por rubro</p>
            </div>
          </div>

          {uncommitted < 0 && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-center gap-2">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              Los rubros estimados superan el presupuesto disponible en <strong>{fmt(Math.abs(uncommitted))}</strong>.
            </div>
          )}
        </>
      ) : (
        <p className="text-xs text-neutral-400 text-center py-4">
          Define el presupuesto disponible con el lápiz para ver el análisis completo.
        </p>
      )}
    </div>
  );
}
