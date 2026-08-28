"use client";

import { useTransition, useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, Copy } from "lucide-react";
import { importGuestsAction } from "@/modules/admin/actions/import-guests";
import type { ImportPreviewResult } from "@/modules/admin/actions/import-guests";

interface Props {
  preview: ImportPreviewResult;
  filename: string;
  targetEventId?: string;
  targetEventName?: string;
  multiEvent?: boolean;
  onReset: () => void;
}

export function GuestImportPreview({
  preview,
  filename,
  targetEventId,
  targetEventName,
  multiEvent = true,
  onReset,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{
    imported?: number;
    error?: string;
  } | null>(null);

  function handleConfirm() {
    const validRows = preview.rows.filter(
      (r) => r.errors.length === 0 && !r.isDuplicate
    );
    startTransition(async () => {
      const res = await importGuestsAction(filename, validRows, targetEventId);
      if ("error" in res) {
        setResult({ error: res.error });
      } else {
        setResult({ imported: res.imported });
      }
    });
  }

  if (result?.imported !== undefined) {
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <CheckCircle2 className="h-12 w-12 text-green-500" />
        <p className="text-lg font-semibold text-neutral-900">
          {result.imported} invitados importados
        </p>
        <p className="text-sm text-neutral-500">
          Están en estado <strong>pendiente de aprobación</strong>
          {targetEventName ? (
            <>
              {" "}
              asignados a <strong>{targetEventName}</strong>
              {targetEventName.toLowerCase().includes("civil")
                ? " (no en Religiosa)"
                : null}
            </>
          ) : null}
          .
        </p>
        <button
          onClick={onReset}
          className="mt-2 text-sm text-neutral-500 underline hover:text-neutral-800"
        >
          Importar otro archivo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!multiEvent && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Multi-evento desactivado: los invitados se asignarán solo a la boda Religiosa aunque
          elijas otro evento. Activa <code className="font-mono">MULTI_EVENT_WEDDING_ENABLED=true</code>{" "}
          para importar a Civil.
        </div>
      )}
      {targetEventName && (
        <p className="text-xs text-neutral-500">
          Destino: <strong className="text-neutral-800">{targetEventName}</strong>
        </p>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        <StatChip label="Total" value={preview.totalRows} />
        <StatChip label="Válidos" value={preview.validRows} accent="green" />
        <StatChip label="Errores" value={preview.invalidRows} accent="red" />
        <StatChip label="Duplicados" value={preview.duplicateRows} accent="yellow" />
        <StatChip label="Novia" value={preview.brideCount} />
        <StatChip label="Novio" value={preview.groomCount} />
      </div>

      {result?.error && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {result.error}
        </div>
      )}

      {/* Row table */}
      <div className="overflow-x-auto rounded-lg border border-neutral-200 max-h-96 overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="bg-neutral-50 sticky top-0 border-b border-neutral-200">
            <tr>
              {["#", "Nombre", "Teléfono", "Email", "Lado", "Tipo", "Max", "Estado"].map(
                (h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left font-medium text-neutral-500 uppercase tracking-wide"
                  >
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {preview.rows.map((row) => {
              const hasError = row.errors.length > 0;
              const isDup = row.isDuplicate;
              return (
                <tr
                  key={row.rowIndex}
                  className={
                    hasError
                      ? "bg-red-50"
                      : isDup
                      ? "bg-yellow-50"
                      : "hover:bg-neutral-50"
                  }
                >
                  <td className="px-3 py-2 text-neutral-400">{row.rowIndex}</td>
                  <td className="px-3 py-2 font-medium text-neutral-800">
                    {row.nombre || <span className="text-red-400">—</span>}
                  </td>
                  <td className="px-3 py-2 text-neutral-500">{row.telefono ?? "—"}</td>
                  <td className="px-3 py-2 text-neutral-500">{row.email ?? "—"}</td>
                  <td className="px-3 py-2 text-neutral-500">{row.lado ?? "—"}</td>
                  <td className="px-3 py-2 text-neutral-400 font-mono">
                    {row.tipo_invitacion ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-neutral-500">{row.max_acompanantes ?? 1}</td>
                  <td className="px-3 py-2">
                    {hasError ? (
                      <span
                        className="text-red-600 cursor-help"
                        title={row.errors.join(", ")}
                      >
                        ✗ Error
                      </span>
                    ) : isDup ? (
                      <span className="text-yellow-600">⚠ Duplicado</span>
                    ) : (
                      <span className="text-green-600">✓ OK</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleConfirm}
          disabled={isPending || preview.validRows === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-neutral-900 text-white text-sm font-medium rounded-lg hover:bg-neutral-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Importar {preview.validRows} invitados válidos
        </button>
        <button
          onClick={onReset}
          disabled={isPending}
          className="text-sm text-neutral-500 underline hover:text-neutral-800"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: "green" | "red" | "yellow";
}) {
  const colors = {
    green: "text-green-700 bg-green-50 border-green-200",
    red: "text-red-700 bg-red-50 border-red-200",
    yellow: "text-yellow-700 bg-yellow-50 border-yellow-200",
  };
  const cls = accent ? colors[accent] : "text-neutral-700 bg-white border-neutral-200";
  return (
    <div className={`rounded-lg border px-3 py-3 text-center ${cls}`}>
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-xs mt-0.5 opacity-80">{label}</p>
    </div>
  );
}
