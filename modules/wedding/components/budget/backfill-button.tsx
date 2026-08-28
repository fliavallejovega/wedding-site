"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { backfillBudgetDataAction } from "@/modules/wedding/actions/budget";

export function BackfillButton() {
  const [loading, setLoading] = useState(false);

  async function handleBackfill() {
    if (!confirm("¿Sincronizar todos los rubros? Se crearán proveedores y pagos faltantes. Esta operación es segura y puede ejecutarse varias veces.")) return;
    setLoading(true);
    try {
      const result = await backfillBudgetDataAction();
        if ("error" in result) {
        toast.error(`Error en backfill: ${result.error}`);
      } else {
        const msgs: string[] = [];
        if (result.vendorsCreated > 0) msgs.push(`${result.vendorsCreated} proveedor${result.vendorsCreated !== 1 ? "es" : ""} creado${result.vendorsCreated !== 1 ? "s" : ""}`);
        if (result.categoriesFixed > 0) msgs.push(`${result.categoriesFixed} categoría${result.categoriesFixed !== 1 ? "s" : ""} corregida${result.categoriesFixed !== 1 ? "s" : ""}`);
        if (result.paymentsCreated > 0) msgs.push(`${result.paymentsCreated} pago${result.paymentsCreated !== 1 ? "s" : ""} sincronizado${result.paymentsCreated !== 1 ? "s" : ""}`);
        if (msgs.length === 0) {
          toast.success("Todo ya estaba sincronizado. Sin cambios necesarios.");
        } else {
          toast.success(`Backfill completado: ${msgs.join(" · ")}.`);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleBackfill}
      disabled={loading}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:border-neutral-300 disabled:opacity-50 transition-colors"
      title="Crea proveedores y registros de pagos faltantes para todos los rubros existentes"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Sincronizando…" : "Sincronizar datos"}
    </button>
  );
}
