import { adminClient } from "@/lib/supabase/admin";
import type { InvitationStatus } from "@/types/database";
import { isMultiEventSchemaMissing, MULTI_EVENT_MIGRATION_HINT } from "./schema";

export interface MigrationGateCheck {
  name: string;
  legacy: number;
  religious: number;
  civil: number;
  ok: boolean;
  detail?: string;
}

export interface MigrationGateReport {
  checks: MigrationGateCheck[];
  canActivate: boolean;
  primaryEventId: string | null;
  civilEventId: string | null;
  generatedAt: string;
}

function statusDistribution(
  rows: { status: string }[]
): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});
}

function distributionsEqual(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  }
  return true;
}

/** Compare legacy data vs primary (Religiosa) participation; Civil must be empty. */
export async function runMigrationGateReport(): Promise<MigrationGateReport> {
  const { data: events, error: eventsError } = await adminClient
    .from("wedding_events")
    .select("id, slug, is_primary, is_active");

  if (eventsError && isMultiEventSchemaMissing(eventsError)) {
    return {
      checks: [
        {
          name: "schema_migrations_applied",
          legacy: 0,
          religious: 0,
          civil: 0,
          ok: false,
          detail: MULTI_EVENT_MIGRATION_HINT,
        },
      ],
      canActivate: false,
      primaryEventId: null,
      civilEventId: null,
      generatedAt: new Date().toISOString(),
    };
  }

  const primary = events?.find((e) => e.is_primary) ?? null;
  const civil = events?.find((e) => e.slug === "civil") ?? null;
  const primaryId = primary?.id ?? null;
  const civilId = civil?.id ?? null;

  const checks: MigrationGateCheck[] = [];

  if (!primaryId) {
    return {
      checks: [
        {
          name: "primary_event_exists",
          legacy: 0,
          religious: 0,
          civil: 0,
          ok: false,
          detail: "No primary wedding_events row",
        },
      ],
      canActivate: false,
      primaryEventId: null,
      civilEventId: civilId,
      generatedAt: new Date().toISOString(),
    };
  }

  const { count: legacyGuestCount } = await adminClient
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("active", true)
    .is("deleted_at", null);

  const { count: participationCount } = await adminClient
    .from("guest_event_participation")
    .select("id", { count: "exact", head: true })
    .eq("wedding_event_id", primaryId)
    .eq("invited", true);

  const legacyGuests = legacyGuestCount ?? 0;
  const religiousParticipation = participationCount ?? 0;

  checks.push({
    name: "active_guests_vs_primary_participation",
    legacy: legacyGuests,
    religious: religiousParticipation,
    civil: 0,
    ok: legacyGuests === religiousParticipation,
  });

  const { data: legacyGuestsRows } = await adminClient
    .from("guests")
    .select("invitation_status, number_of_attendees")
    .eq("active", true)
    .is("deleted_at", null);

  const { data: partRows } = await adminClient
    .from("guest_event_participation")
    .select("rsvp_status, number_of_attendees")
    .eq("wedding_event_id", primaryId);

  const legacyDist = statusDistribution(
    (legacyGuestsRows ?? []).map((g) => ({ status: g.invitation_status as string }))
  );
  const religiousDist = statusDistribution(
    (partRows ?? []).map((p) => ({ status: p.rsvp_status as string }))
  );

  checks.push({
    name: "rsvp_status_distribution",
    legacy: Object.values(legacyDist).reduce((a, b) => a + b, 0),
    religious: Object.values(religiousDist).reduce((a, b) => a + b, 0),
    civil: 0,
    ok: distributionsEqual(legacyDist, religiousDist),
    detail: `legacy=${JSON.stringify(legacyDist)} religious=${JSON.stringify(religiousDist)}`,
  });

  const legacyConfirmedAttendees = (legacyGuestsRows ?? [])
    .filter((g) => g.invitation_status === "confirmed")
    .reduce((s, g) => s + (g.number_of_attendees ?? 0), 0);

  const religiousConfirmedAttendees = (partRows ?? [])
    .filter((p) => p.rsvp_status === "confirmed")
    .reduce((s, p) => s + (p.number_of_attendees ?? 0), 0);

  checks.push({
    name: "confirmed_attendees_sum",
    legacy: legacyConfirmedAttendees,
    religious: religiousConfirmedAttendees,
    civil: 0,
    ok: legacyConfirmedAttendees === religiousConfirmedAttendees,
  });

  const { count: legacyTables } = await adminClient
    .from("wedding_tables")
    .select("id", { count: "exact", head: true });

  const { count: religiousTables } = await adminClient
    .from("wedding_tables")
    .select("id", { count: "exact", head: true })
    .eq("wedding_event_id", primaryId);

  const { count: civilTables } = civilId
    ? await adminClient
        .from("wedding_tables")
        .select("id", { count: "exact", head: true })
        .eq("wedding_event_id", civilId)
    : { count: 0 };

  checks.push({
    name: "wedding_tables_count",
    legacy: legacyTables ?? 0,
    religious: religiousTables ?? 0,
    civil: civilTables ?? 0,
    ok: (legacyTables ?? 0) === (religiousTables ?? 0) && (civilTables ?? 0) === 0,
  });

  const { count: legacyAssignments } = await adminClient
    .from("table_assignments")
    .select("id", { count: "exact", head: true });

  const { count: religiousAssignments } = await adminClient
    .from("table_assignments")
    .select("id", { count: "exact", head: true })
    .eq("wedding_event_id", primaryId);

  const { count: civilAssignments } = civilId
    ? await adminClient
        .from("table_assignments")
        .select("id", { count: "exact", head: true })
        .eq("wedding_event_id", civilId)
    : { count: 0 };

  checks.push({
    name: "table_assignments_count",
    legacy: legacyAssignments ?? 0,
    religious: religiousAssignments ?? 0,
    civil: civilAssignments ?? 0,
    ok:
      (legacyAssignments ?? 0) === (religiousAssignments ?? 0) &&
      (civilAssignments ?? 0) === 0,
  });

  const { count: legacyTimeline } = await adminClient
    .from("wedding_timeline_events")
    .select("id", { count: "exact", head: true });

  const { count: religiousTimeline } = await adminClient
    .from("wedding_timeline_events")
    .select("id", { count: "exact", head: true })
    .eq("wedding_event_id", primaryId);

  const { count: civilTimeline } = civilId
    ? await adminClient
        .from("wedding_timeline_events")
        .select("id", { count: "exact", head: true })
        .eq("wedding_event_id", civilId)
    : { count: 0 };

  const nullTimeline = await adminClient
    .from("wedding_timeline_events")
    .select("id", { count: "exact", head: true })
    .is("wedding_event_id", null);

  const legacyTl = legacyTimeline ?? 0;
  const religiousTl = (religiousTimeline ?? 0) + (nullTimeline.count ?? 0);

  checks.push({
    name: "timeline_events_count",
    legacy: legacyTl,
    religious: religiousTl,
    civil: civilTimeline ?? 0,
    ok: legacyTl === religiousTl && (civilTimeline ?? 0) === 0,
  });

  if (civilId) {
    const { count: civilParticipation } = await adminClient
      .from("guest_event_participation")
      .select("id", { count: "exact", head: true })
      .eq("wedding_event_id", civilId);

    checks.push({
      name: "civil_participation_empty",
      legacy: 0,
      religious: 0,
      civil: civilParticipation ?? 0,
      ok: (civilParticipation ?? 0) === 0,
    });

    // Civil must start empty for the per-event CMS / galleries / analytics too.
    // A missing table (migrations 029/030 not applied) blocks activation with a hint.
    for (const t of [
      "wedding_event_content",
      "wedding_event_photos",
      "event_analytics",
    ] as const) {
      const { count, error } = await adminClient
        .from(t)
        .select("id", { count: "exact", head: true })
        .eq("wedding_event_id", civilId);
      checks.push({
        name: `civil_${t}_empty`,
        legacy: 0,
        religious: 0,
        civil: count ?? 0,
        ok: !error && (count ?? 0) === 0,
        detail: error
          ? `Tabla ${t} ausente — aplica migraciones 029/030 antes de activar`
          : undefined,
      });
    }
  }

  const { count: participationDeletedGuests } = await adminClient
    .from("guest_event_participation")
    .select("guest_id, guests!inner(deleted_at)", { count: "exact", head: true })
    .not("guests.deleted_at", "is", null);

  checks.push({
    name: "participation_rows_deleted_guests",
    legacy: 0,
    religious: 0,
    civil: participationDeletedGuests ?? 0,
    ok: (participationDeletedGuests ?? 0) === 0,
    detail: "guest_event_participation no debe referenciar invitados borrados",
  });

  const { count: aliveGuestCount } = await adminClient
    .from("guests")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null);

  const activeEventIds = (events ?? [])
    .filter((e) => e.is_active)
    .map((e) => e.id);
  const expectedParticipationRows = (aliveGuestCount ?? 0) * activeEventIds.length;

  const { count: actualParticipationRows } =
    activeEventIds.length > 0
      ? await adminClient
          .from("guest_event_participation")
          .select("id", { count: "exact", head: true })
          .in("wedding_event_id", activeEventIds)
          .in(
            "guest_id",
            (
              await adminClient
                .from("guests")
                .select("id")
                .is("deleted_at", null)
            ).data?.map((g) => g.id) ?? []
          )
      : { count: 0 };

  checks.push({
    name: "participation_rows_per_alive_guest",
    legacy: expectedParticipationRows,
    religious: actualParticipationRows ?? 0,
    civil: 0,
    ok: expectedParticipationRows === (actualParticipationRows ?? 0),
    detail: "Cada invitado vivo debe tener una fila por evento activo",
  });

  if (civilId) {
    const { count: civilInvitedAlive } = await adminClient
      .from("guest_event_participation")
      .select("guest_id, guests!inner(id)", { count: "exact", head: true })
      .eq("wedding_event_id", civilId)
      .eq("invited", true)
      .is("guests.deleted_at", null);

    checks.push({
      name: "civil_invited_alive_count",
      legacy: 0,
      religious: 0,
      civil: civilInvitedAlive ?? 0,
      ok: true,
      detail: `invitados vivos con invited=true en Civil: ${civilInvitedAlive ?? 0}`,
    });
  }

  if (primaryId) {
    const { count: religiousInvitedAlive } = await adminClient
      .from("guest_event_participation")
      .select("guest_id, guests!inner(id)", { count: "exact", head: true })
      .eq("wedding_event_id", primaryId)
      .eq("invited", true)
      .is("guests.deleted_at", null);

    checks.push({
      name: "religious_invited_alive_count",
      legacy: 0,
      religious: religiousInvitedAlive ?? 0,
      civil: 0,
      ok: true,
      detail: `invitados vivos con invited=true en Religiosa: ${religiousInvitedAlive ?? 0}`,
    });
  }

  const canActivate = checks.every((c) => c.ok);

  return {
    checks,
    canActivate,
    primaryEventId: primaryId,
    civilEventId: civilId,
    generatedAt: new Date().toISOString(),
  };
}

export function canActivateMultiEvent(report: MigrationGateReport): boolean {
  return report.canActivate;
}
