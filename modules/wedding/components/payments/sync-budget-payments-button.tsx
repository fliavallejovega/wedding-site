"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { syncBudgetAmountPaidFromPaymentsAction } from "@/modules/wedding/actions/payments";

export function SyncBudgetPaymentsButton() {
  const [loading, setLoading] = useState(false);

  async function handleSync() {
    if (
      !confirm(
        "¿Recalcular los montos pagados de todos los rubros según el historial de pagos? Corrige datos desfasados por borrados anteriores.",
      )
    ) {
      return;
    }

    setLoading(true);
    try {
      const result = await syncBudgetAmountPaidFromPaymentsAction();
      if ("error" in result) {
        toast.error(`Error al sincronizar: ${result.error}`);
      } else if (result.itemsUpdated === 0) {
        toast.success("Los rubros ya coinciden con el historial de pagos.");
      } else {
        toast.success(
          `${result.itemsUpdated} rubro${result.itemsUpdated !== 1 ? "s" : ""} actualizado${result.itemsUpdated !== 1 ? "s" : ""}.`,
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleSync}
      disabled={loading}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50 text-xs font-medium text-orange-700 hover:bg-orange-100 hover:border-orange-300 disabled:opacity-50 transition-colors"
      title="Recalcula amount_paid de cada rubro sumando sus pagos registrados"
    >
      <RotateCcw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Corrigiendo…" : "Corregir montos pagados"}
    </button>
  );
}
