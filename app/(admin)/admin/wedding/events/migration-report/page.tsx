import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { runMigrationGateReport } from "@/lib/wedding-events/migration-gate";

export const metadata = { title: "Reporte migración multi-evento" };

export default async function MigrationReportPage() {
  await requireAdmin();
  const report = await runMigrationGateReport();
  const flagOn = isMultiEventWeddingEnabled();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link href="/admin/wedding/events" className="text-sm text-neutral-500 underline">
          ← Eventos
        </Link>
        <h1 className="text-xl font-semibold text-neutral-900 mt-2">Reporte pre-activación</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Comparación legacy vs evento primario (Religiosa). Civil debe estar vacío.
        </p>
      </div>

      <div
        className={`rounded-xl border p-4 ${
          report.canActivate
            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
            : "border-red-200 bg-red-50 text-red-900"
        }`}
      >
        <p className="font-medium">
          {report.canActivate
            ? "Listo para activar MULTI_EVENT_WEDDING_ENABLED=true"
            : "ABORTAR ACTIVACIÓN — hay diferencias"}
        </p>
        <p className="text-sm mt-1 opacity-90">
          Flag actual: {flagOn ? "true" : "false"} · Generado: {report.generatedAt}
        </p>
      </div>

      <table className="w-full text-sm border border-neutral-200 rounded-xl overflow-hidden">
        <thead className="bg-neutral-50 text-left">
          <tr>
            <th className="px-4 py-2 font-medium">Check</th>
            <th className="px-4 py-2 font-medium">Legacy</th>
            <th className="px-4 py-2 font-medium">Religiosa</th>
            <th className="px-4 py-2 font-medium">Civil</th>
            <th className="px-4 py-2 font-medium">OK</th>
          </tr>
        </thead>
        <tbody>
          {report.checks.map((c) => (
            <tr key={c.name} className="border-t border-neutral-100">
              <td className="px-4 py-2 font-mono text-xs">{c.name}</td>
              <td className="px-4 py-2">{c.legacy}</td>
              <td className="px-4 py-2">{c.religious}</td>
              <td className="px-4 py-2">{c.civil}</td>
              <td className="px-4 py-2">{c.ok ? "✓" : "✗"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {report.checks.some((c) => c.detail) && (
        <pre className="text-xs bg-neutral-50 border rounded-lg p-3 overflow-x-auto">
          {report.checks
            .filter((c) => c.detail)
            .map((c) => `${c.name}: ${c.detail}`)
            .join("\n")}
        </pre>
      )}
    </div>
  );
}
