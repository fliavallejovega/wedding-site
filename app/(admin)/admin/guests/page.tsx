import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { GuestsClient } from "@/modules/admin/components/guests-client";
import { GuestsStatsAsync } from "@/modules/admin/components/guests-stats-async";
import { fetchAdminGuests } from "@/modules/admin/queries/list-guests";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { fetchParticipationForAdmin } from "@/lib/wedding-events/participation-admin";
import { computeEventStats } from "@/lib/wedding-events/guest-stats";
import { Plus, Upload, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Todos los invitados — CMS" };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    status?: string;
    side?: string;
    type?: string;
    seating?: string;
    search?: string;
    event?: string;
    rsvp?: string;
  }>;
}

export default async function GuestsPage({ searchParams }: PageProps) {
  await requireAdmin();
  const filters = await searchParams;
  const multi = isMultiEventWeddingEnabled();
  const supabase = await createClient();

  const guestsFetch = fetchAdminGuests();

  const [
    weddingEvents,
    { guests: all, error: guestsError, pendingFamilyMigrations },
    { data: invitationTypes },
    { data: assignments },
    { data: familyGroupsRows },
  ] = await Promise.all([
    multi ? getWeddingEventsAdmin() : Promise.resolve([]),
    guestsFetch,
    supabase.from("invitation_types").select("id, slug, name"),
    supabase
      .from("table_assignments")
      .select("guest_id, table_id, wedding_tables(table_number, name)"),
    supabase.from("family_groups").select("name").order("name"),
  ]);

  const activeEvents = weddingEvents.filter((e) => e.is_active);

  const tableAssignmentMap: Record<string, { tableNumber: number | null; tableName: string }> = {};
  for (const a of (assignments ?? []) as Array<{
    guest_id: string;
    table_id: string;
    wedding_tables: { table_number: number | null; name: string } | null;
  }>) {
    const t = a.wedding_tables;
    tableAssignmentMap[a.guest_id] = {
      tableNumber: t?.table_number ?? null,
      tableName: t?.name ?? "",
    };
  }
  const assignedGuestIds = new Set(Object.keys(tableAssignmentMap));

  const typeMap = Object.fromEntries(
    (invitationTypes ?? []).map((t) => [t.id, { name: t.name, slug: t.slug }])
  );

  const existingGroups = [
    ...new Set([
      ...((familyGroupsRows ?? []).map((r) => r.name).filter(Boolean) as string[]),
      ...(all.map((g) => g.family_group).filter(Boolean) as string[]),
    ]),
  ].sort();

  const { participationByGuest, participationRsvpRows } =
    multi && activeEvents.length > 0
      ? await fetchParticipationForAdmin(activeEvents.map((e) => e.id))
      : { participationByGuest: {}, participationRsvpRows: [] };

  const eventOptions = activeEvents.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    is_primary: e.is_primary,
  }));

  const totalInvited =
    multi && eventOptions.length > 0
      ? computeEventStats(all, eventOptions, participationByGuest).uniqueGuestTotal
      : all.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Todos los invitados</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {totalInvited} invitados
            {multi && eventOptions.length > 0
              ? " — filtra por Religiosa, Civil o ambas"
              : " — vista global"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/guests/grupos"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "gap-1.5"
            )}
          >
            <Users className="h-4 w-4" />
            Grupos
          </Link>
          <Link
            href="/admin/guests/import"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "gap-1.5"
            )}
          >
            <Upload className="h-4 w-4" />
            Importar
          </Link>
          <Link
            href="/admin/guests/new"
            className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}
          >
            <Plus className="h-4 w-4" />
            Nuevo
          </Link>
        </div>
      </div>

      {guestsError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Error al cargar invitados: {guestsError}. Los datos en base de datos no se
          han borrado; revisa las migraciones pendientes (035, 036) o la conexión a
          Supabase.
        </div>
      )}

      {pendingFamilyMigrations && !guestsError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Faltan migraciones de grupos familiares (035 y 036). Los invitados se muestran
          con datos básicos. Aplica esas migraciones en Supabase para RSVP por persona.
        </div>
      )}

      <GuestsStatsAsync
        guestsFetch={guestsFetch}
        invitationTypes={invitationTypes ?? []}
        activeEvents={eventOptions}
        participationByGuest={participationByGuest}
        participationRsvpRows={participationRsvpRows}
        multiEvent={multi}
      />

      <GuestsClient
        guests={all}
        typeMap={typeMap}
        invitationTypes={invitationTypes ?? []}
        tableAssignmentMap={tableAssignmentMap}
        assignedGuestIds={[...assignedGuestIds]}
        existingGroups={existingGroups}
        initialFilters={filters}
        weddingEvents={eventOptions}
        participationByGuest={participationByGuest}
        participationRsvpRows={participationRsvpRows}
      />
    </div>
  );
}
