import { requireAdmin } from "@/lib/auth/session";
import { redirectLegacyWeddingRouteToPrimary } from "@/lib/wedding-events/legacy-redirects";
import { getDayControlData } from "@/modules/wedding/queries/day-control";
import { DayControlClient } from "@/modules/wedding/components/day-control/day-control-client";

export const metadata = { title: "Día D — Control Panel" };

export default async function DayControlPage() {
  await requireAdmin();
  await redirectLegacyWeddingRouteToPrimary("day-control");
  const rows = await getDayControlData();
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-neutral-900">Panel de Control — Día D</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Monitoreo en tiempo real del evento. Marca cada momento como activo, completado o retrasado.
        </p>
      </div>
      <DayControlClient rows={rows} />
    </div>
  );
}
