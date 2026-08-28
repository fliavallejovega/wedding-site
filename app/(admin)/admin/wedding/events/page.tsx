import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { getWeddingEventsAdmin, isMultiEventSchemaReady } from "@/lib/wedding-events/queries";
import { MULTI_EVENT_MIGRATION_HINT } from "@/lib/wedding-events/schema";
import { EventsClient } from "@/modules/wedding/components/events/events-client";

export const metadata = { title: "Eventos — Boda" };

export default async function WeddingEventsPage() {
  await requireAdmin();
  const [events, schemaReady] = await Promise.all([
    getWeddingEventsAdmin(),
    isMultiEventSchemaReady(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Eventos de la boda</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Arquitectura multi-evento: religiosa, civil y futuros momentos.
          </p>
        </div>
        {schemaReady && (
          <Link
            href="/admin/wedding/events/migration-report"
            className="text-sm text-neutral-600 underline"
          >
            Reporte de migración
          </Link>
        )}
      </div>
      {!schemaReady ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950">
          <p className="font-medium">Migración de base de datos pendiente</p>
          <p className="mt-1 text-amber-900/90">{MULTI_EVENT_MIGRATION_HINT}</p>
          <p className="mt-2 text-xs text-amber-800">
            Archivos:{" "}
            <code className="bg-amber-100 px-1 rounded">
              supabase/migrations/026_wedding_events_and_participation.sql
            </code>
            ,{" "}
            <code className="bg-amber-100 px-1 rounded">
              027_seating_multi_event.sql
            </code>
          </p>
        </div>
      ) : (
        <EventsClient events={events} />
      )}
    </div>
  );
}
