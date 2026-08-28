import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/lib/auth/session";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { fetchParticipationForAdmin } from "@/lib/wedding-events/participation-admin";
import { fetchAdminGuestsForRsvp, type AdminGuestListRow } from "@/modules/admin/queries/list-guests";
import {
  guestInvitedToEvent,
  getPrimaryEventId,
  type GuestParticipationMap,
} from "@/lib/wedding-events/guest-invited";
import { filterGuestsInvitedToAnyEvent } from "@/lib/wedding-events/guest-stats";
import {
  extendParticipationMap,
  resolveGuestRsvpStatus,
  computeRsvpDashboardStats,
} from "@/lib/wedding-events/rsvp-dashboard";
import {
  buildRsvpParticipationMatrix,
  computeRsvpByEventProgress,
  countConfirmedVegetarians,
  countPartyAttendees,
  getRecentConfirmations,
  type RecentConfirmation,
} from "@/lib/wedding-events/rsvp-admin-matrix";
import { RsvpStatusEditor } from "@/modules/admin/components/rsvp-status-editor";
import { PartyAttendanceEditor } from "@/modules/admin/components/party-attendance-editor";
import type { InvitationStatus } from "@/types/database";

export const metadata = { title: "RSVP Dashboard" };

interface PageProps {
  searchParams: Promise<{ status?: string; type?: string; party?: string }>;
}

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinado",
};

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
  confirmed: "bg-green-50 text-green-700 border-green-200",
  declined: "bg-red-50 text-red-600 border-red-200",
};

/** Builds an /admin/rsvp URL from the current filters, applying overrides (null clears that filter). */
function buildRsvpHref(
  current: { type?: string; status?: string; party?: string },
  overrides: { type?: string | null; status?: string | null; party?: string | null }
): string {
  const type = overrides.type === undefined ? (current.type ?? "") : (overrides.type ?? "");
  const status = overrides.status === undefined ? (current.status ?? "") : (overrides.status ?? "");
  const party = overrides.party === undefined ? (current.party ?? "") : (overrides.party ?? "");
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (party) params.set("party", party);
  const qs = params.toString();
  return qs ? `/admin/rsvp?${qs}` : "/admin/rsvp";
}

function toRsvpGuest(g: AdminGuestListRow) {
  return {
    id: g.id,
    name: g.name,
    username: g.username ?? null,
    side: g.side,
    approval_status: g.approval_status,
    invitation_type_id: g.invitation_type_id,
    family_group: g.family_group,
    invitation_status: g.invitation_status ?? "pending",
    number_of_attendees: g.number_of_attendees ?? 0,
    max_attendees: g.max_attendees ?? 1,
    confirmation_notes: g.confirmation_notes ?? null,
    confirmed_at: g.confirmed_at ?? null,
    declined_at: g.declined_at ?? null,
    is_vegetarian: g.is_vegetarian,
    vegetarian_attendees: g.vegetarian_attendees ?? 0,
    attends_party: g.attends_party,
  };
}

function statLabel(base: string, eventName: string | null, showEvent: boolean): string {
  return showEvent && eventName ? `${base} (${eventName})` : base;
}

type EventStatsBundle = {
  confirmed: number;
  pending: number;
  declined: number;
  totalAttendees: number;
  totalVegetarians: number;
  totalPartyAttendees: number;
};

function computeEventStatsBundle(
  guests: ReturnType<typeof toRsvpGuest>[],
  eventId: string,
  eventRefs: { id: string; slug: string; name: string; is_primary: boolean }[],
  participationRsvp: ReturnType<typeof extendParticipationMap>,
  participationByGuest: GuestParticipationMap,
  primaryEventId: string | null,
  attendsPartyByGuestId: Record<string, boolean | null>
): EventStatsBundle {
  const stats = computeRsvpDashboardStats({
    guests,
    activeEvents: eventRefs,
    participationByGuest: participationRsvp,
    multiEvent: true,
    eventId,
  });

  const totalVegetarians = countConfirmedVegetarians(
    guests,
    eventId,
    eventRefs,
    participationRsvp,
    participationByGuest,
    primaryEventId
  );

  const totalPartyAttendees =
    eventId === primaryEventId
      ? countPartyAttendees(
          guests,
          eventId,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          attendsPartyByGuestId
        )
      : 0;

  return {
    confirmed: stats.confirmed,
    pending: stats.pending,
    declined: stats.declined,
    totalAttendees: stats.totalAttendees,
    totalVegetarians,
    totalPartyAttendees,
  };
}

export default async function RsvpPage({ searchParams }: PageProps) {
  await requireAdmin();
  const { status: filterStatus, type: filterType, party: filterParty } = await searchParams;
  const multi = isMultiEventWeddingEnabled();
  const hrefCurrent = {
    type: filterType,
    status: filterStatus,
    party: filterParty,
  };

  const events = multi ? await getWeddingEventsAdmin() : [];
  const activeEvents = events.filter((e) => e.is_active);

  const guestFetch = await fetchAdminGuestsForRsvp();
  let rows = guestFetch.guests;

  const eventRefs = activeEvents.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    is_primary: e.is_primary,
  }));

  const selectedEvent = filterType
    ? activeEvents.find((e) => e.slug === filterType)
    : undefined;

  const { participationByGuest, participationRsvpRows } =
    multi && activeEvents.length > 0
      ? await fetchParticipationForAdmin(activeEvents.map((e) => e.id))
      : { participationByGuest: {} as GuestParticipationMap, participationRsvpRows: [] };

  const participationRsvp = extendParticipationMap(
    participationByGuest,
    participationRsvpRows
  );
  const primaryEventId = getPrimaryEventId(eventRefs);

  if (multi && selectedEvent) {
    rows = rows.filter((g) =>
      guestInvitedToEvent(g.id, selectedEvent.id, participationByGuest, primaryEventId)
    );
  }

  const scopedRows = rows;
  const statsEventId = selectedEvent?.id ?? primaryEventId ?? null;
  const statsEventName =
    selectedEvent?.name ??
    eventRefs.find((e) => e.id === primaryEventId)?.name ??
    null;
  const showEventOnStatLabels = multi && !selectedEvent && Boolean(statsEventName);

  const allRsvpGuests = guestFetch.guests.map(toRsvpGuest);
  const scopedRsvpGuests = scopedRows.map(toRsvpGuest);

  const uniqueInvitedCount =
    multi && activeEvents.length > 0
      ? filterGuestsInvitedToAnyEvent(
          guestFetch.guests,
          eventRefs,
          participationByGuest
        ).length
      : guestFetch.guests.length;

  const eventRsvpStats =
    multi && activeEvents.length > 0 && statsEventId
      ? computeRsvpDashboardStats({
          guests: scopedRsvpGuests,
          activeEvents: eventRefs,
          participationByGuest: participationRsvp,
          multiEvent: true,
          eventId: statsEventId,
        })
      : null;

  const rsvpByEvent =
    multi && activeEvents.length > 0
      ? computeRsvpByEventProgress(allRsvpGuests, eventRefs, participationRsvp)
      : [];

  const rsvpResolveOpts = {
    activeEvents: eventRefs,
    participationInvited: participationByGuest,
  };

  if (filterStatus && ["pending", "confirmed", "declined"].includes(filterStatus)) {
    if (multi && activeEvents.length > 0 && statsEventId) {
      rows = rows.filter(
        (g) =>
          resolveGuestRsvpStatus(
            {
              id: g.id,
              invitation_status: g.invitation_status,
              number_of_attendees: g.number_of_attendees,
              max_attendees: g.max_attendees,
              confirmation_notes: g.confirmation_notes,
              confirmed_at: g.confirmed_at,
              declined_at: g.declined_at,
            },
            statsEventId,
            participationRsvp,
            primaryEventId,
            rsvpResolveOpts
          ) === filterStatus
      );
    } else {
      rows = rows.filter((g) => g.invitation_status === filterStatus);
    }
  }

  const maxAttendeesByGuestEvent: Record<string, Record<string, number>> = {};
  const attendsPartyByParticipation: Record<string, Record<string, boolean | null>> = {};
  for (const row of participationRsvpRows) {
    if (row.max_attendees != null) {
      if (!maxAttendeesByGuestEvent[row.guest_id]) {
        maxAttendeesByGuestEvent[row.guest_id] = {};
      }
      maxAttendeesByGuestEvent[row.guest_id][row.wedding_event_id] = row.max_attendees;
    }
    if (row.attends_party !== null) {
      if (!attendsPartyByParticipation[row.guest_id]) {
        attendsPartyByParticipation[row.guest_id] = {};
      }
      attendsPartyByParticipation[row.guest_id][row.wedding_event_id] = row.attends_party;
    }
  }

  if (filterParty === "yes" || filterParty === "no" || filterParty === "pending") {
    const partyEventId = primaryEventId ?? statsEventId;
    rows = rows.filter((g) => {
      const attends =
        attendsPartyByParticipation[g.id]?.[partyEventId ?? ""] ??
        g.attends_party ??
        null;

      if (filterParty === "yes") {
        if (attends !== true) return false;
        if (multi && partyEventId) {
          return (
            resolveGuestRsvpStatus(
              {
                id: g.id,
                invitation_status: g.invitation_status,
                number_of_attendees: g.number_of_attendees,
                max_attendees: g.max_attendees,
                confirmation_notes: g.confirmation_notes,
                confirmed_at: g.confirmed_at,
                declined_at: g.declined_at,
              },
              partyEventId,
              participationRsvp,
              primaryEventId,
              rsvpResolveOpts
            ) === "confirmed"
          );
        }
        return g.invitation_status === "confirmed";
      }

      if (filterParty === "no") return attends === false;
      return attends === null;
    });
  }

  const eventsToShow = selectedEvent ? [selectedEvent] : activeEvents;

  const { matrix: participationByGuestMatrix, attendsPartyByGuestId } =
    multi && activeEvents.length > 0
      ? buildRsvpParticipationMatrix(
          rows,
          eventsToShow,
          eventRefs,
          participationRsvp,
          participationByGuest,
          maxAttendeesByGuestEvent,
          attendsPartyByParticipation
        )
      : { matrix: {}, attendsPartyByGuestId: {} as Record<string, boolean | null> };

  const statsAttendsPartyByGuestId: Record<string, boolean | null> = {};
  if (primaryEventId) {
    for (const g of scopedRows) {
      statsAttendsPartyByGuestId[g.id] =
        attendsPartyByParticipation[g.id]?.[primaryEventId] ?? g.attends_party ?? null;
    }
  }

  const totalInvited = selectedEvent
    ? (eventRsvpStats?.totalInvited ?? scopedRows.length)
    : multi
      ? uniqueInvitedCount
      : scopedRows.length;
  const confirmed = eventRsvpStats
    ? eventRsvpStats.confirmed
    : scopedRows.filter((g) => g.invitation_status === "confirmed").length;
  const pending = eventRsvpStats
    ? eventRsvpStats.pending
    : scopedRows.filter((g) => g.invitation_status === "pending").length;
  const declined = eventRsvpStats
    ? eventRsvpStats.declined
    : scopedRows.filter((g) => g.invitation_status === "declined").length;
  const totalAttendees = eventRsvpStats
    ? eventRsvpStats.totalAttendees
    : scopedRows
        .filter((g) => g.invitation_status === "confirmed")
        .reduce((sum, g) => sum + (g.number_of_attendees ?? 0), 0);
  const totalVegetarians =
    multi && statsEventId
      ? countConfirmedVegetarians(
          scopedRsvpGuests,
          statsEventId,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId
        )
      : scopedRows.filter(
          (g) => g.invitation_status === "confirmed" && g.is_vegetarian === true
        ).length;
  const totalPartyAttendees =
    multi && statsEventId && statsEventId === primaryEventId
      ? countPartyAttendees(
          scopedRsvpGuests,
          statsEventId,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          statsAttendsPartyByGuestId
        )
      : scopedRows.filter((g) => g.attends_party === true).length;

  function resolveGuestAttendsParty(guestId: string, legacy: boolean | null | undefined): boolean | null {
    if (guestId in attendsPartyByGuestId) return attendsPartyByGuestId[guestId] ?? null;
    return legacy ?? null;
  }

  const legacyEventId = primaryEventId ?? "";

  const confirmedAtByGuestEvent: Record<string, Record<string, string | null>> = {};
  for (const row of participationRsvpRows) {
    if (!confirmedAtByGuestEvent[row.guest_id]) {
      confirmedAtByGuestEvent[row.guest_id] = {};
    }
    confirmedAtByGuestEvent[row.guest_id][row.wedding_event_id] = row.confirmed_at;
  }

  const allAttendsPartyByGuestId: Record<string, boolean | null> = {};
  if (primaryEventId) {
    for (const g of allRsvpGuests) {
      allAttendsPartyByGuestId[g.id] =
        attendsPartyByParticipation[g.id]?.[primaryEventId] ?? g.attends_party ?? null;
    }
  }

  const religiousEvent =
    eventRefs.find((e) => e.is_primary) ?? eventRefs.find((e) => e.slug === "religious");
  const civilEvent = eventRefs.find((e) => e.slug === "civil");
  const showDualEventStats =
    multi && !selectedEvent && Boolean(religiousEvent) && Boolean(civilEvent);

  const religiousStats =
    showDualEventStats && religiousEvent
      ? computeEventStatsBundle(
          allRsvpGuests,
          religiousEvent.id,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          allAttendsPartyByGuestId
        )
      : null;

  const civilStats =
    showDualEventStats && civilEvent
      ? computeEventStatsBundle(
          allRsvpGuests,
          civilEvent.id,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          allAttendsPartyByGuestId
        )
      : null;

  const recentReligiousConfirmations =
    showDualEventStats && religiousEvent
      ? getRecentConfirmations(
          allRsvpGuests,
          religiousEvent.id,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          confirmedAtByGuestEvent
        )
      : [];

  const recentCivilConfirmations =
    showDualEventStats && civilEvent
      ? getRecentConfirmations(
          allRsvpGuests,
          civilEvent.id,
          eventRefs,
          participationRsvp,
          participationByGuest,
          primaryEventId,
          confirmedAtByGuestEvent
        )
      : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">RSVP Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">
          {multi
            ? selectedEvent
              ? `Mostrando solo invitados de ${selectedEvent.name}.`
              : showDualEventStats
                ? "Contadores por boda (Religiosa y Civil). El total único incluye invitados de todos los eventos."
                : statsEventName
                ? `Matriz por evento. Los contadores de estado refieren a ${statsEventName}; el total único incluye todos los eventos.`
                : "Matriz de confirmaciones por evento (Religiosa, Civil, …)."
            : "Confirmaciones de asistencia de todos los invitados."}
        </p>
        {guestFetch.error && (
          <p className="mt-2 text-sm text-red-700">
            Error al cargar invitados: {guestFetch.error}
          </p>
        )}
      </div>

      {/* Stat cards — toca uno para filtrar la tabla de abajo */}
      {showDualEventStats && religiousEvent && civilEvent && religiousStats && civilStats ? (
        <div className="space-y-6">
          <StatCard
            label="Invitados (total único)"
            value={totalInvited}
            href={buildRsvpHref(hrefCurrent, { status: null })}
            active={!filterStatus && !filterType && !filterParty}
          />

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              {religiousEvent.name}
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
              <EventStatCards
                eventSlug={religiousEvent.slug}
                eventName={religiousEvent.name}
                stats={religiousStats}
                filterType={filterType}
                filterStatus={filterStatus}
                filterParty={filterParty}
                showParty
              />
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              {civilEvent.name}
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              <EventStatCards
                eventSlug={civilEvent.slug}
                eventName={civilEvent.name}
                stats={civilStats}
                filterType={filterType}
                filterStatus={filterStatus}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-7">
          <StatCard
            label={
              selectedEvent
                ? `Invitados (${selectedEvent.name})`
                : multi
                  ? "Invitados (total único)"
                  : "Total de invitados"
            }
            value={totalInvited}
            href={buildRsvpHref(hrefCurrent, { status: null })}
            active={!filterStatus && !filterParty}
          />
          <StatCard
            label={statLabel("Confirmaron", statsEventName, showEventOnStatLabels)}
            value={confirmed}
            accent="green"
            href={buildRsvpHref(hrefCurrent, { status: "confirmed", party: null })}
            active={filterStatus === "confirmed"}
          />
          <StatCard
            label={statLabel("Pendientes", statsEventName, showEventOnStatLabels)}
            value={pending}
            accent="yellow"
            href={buildRsvpHref(hrefCurrent, { status: "pending", party: null })}
            active={filterStatus === "pending"}
          />
          <StatCard
            label={statLabel("Declinaron", statsEventName, showEventOnStatLabels)}
            value={declined}
            accent="red"
            href={buildRsvpHref(hrefCurrent, { status: "declined", party: null })}
            active={filterStatus === "declined"}
          />
          <StatCard
            label={statLabel("Asistentes", statsEventName, showEventOnStatLabels)}
            value={totalAttendees}
            accent="blue"
          />
          <StatCard
            label={statLabel("Vegetarianos", statsEventName, showEventOnStatLabels)}
            value={totalVegetarians}
            accent="green"
          />
          <StatCard
            label={statLabel("Fiesta", statsEventName, showEventOnStatLabels)}
            value={totalPartyAttendees}
            accent="blue"
            href={buildRsvpHref(hrefCurrent, {
              status: null,
              party: filterParty === "yes" ? null : "yes",
            })}
            active={filterParty === "yes"}
          />
        </div>
      )}

      {showDualEventStats && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RecentConfirmationsCard
            eventName={religiousEvent!.name}
            confirmations={recentReligiousConfirmations}
          />
          <RecentConfirmationsCard
            eventName={civilEvent!.name}
            confirmations={recentCivilConfirmations}
          />
        </div>
      )}

      {multi && rsvpByEvent.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {(selectedEvent
            ? rsvpByEvent.filter((ev) => ev.eventId === selectedEvent.id)
            : rsvpByEvent
          ).map((ev) => (
            <StatCard
              key={ev.eventId}
              label={`${ev.eventName}: confirmaron`}
              value={ev.confirmed}
              sub={`de ${ev.totalInvited} invitados · ${ev.pending} pend. · ${ev.declined} decl.`}
              accent="green"
              href={buildRsvpHref(
                hrefCurrent,
                { type: ev.eventSlug, status: "confirmed", party: null }
              )}
              active={filterType === ev.eventSlug && filterStatus === "confirmed"}
            />
          ))}
        </div>
      )}

      {/* Filters */}
      <Filters
        currentStatus={filterStatus}
        currentType={filterType}
        currentParty={filterParty}
        events={multi ? eventRefs : []}
      />

      {/* Table */}
      {rows.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          Ningún invitado coincide con los filtros actuales.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr>
                {[
                  "Nombre",
                  "Usuario",
                  "Tipo",
                  ...(multi
                    ? eventsToShow.flatMap((ev) => [
                        `${ev.name} estado`,
                        `${ev.name} asist.`,
                        `${ev.name} veg.`,
                      ])
                    : []),
                  ...(multi ? [] : ["Estado", "Asistentes", "Vegetarianos"]),
                  "Fiesta",
                  "Confirmado el",
                  "Notas",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((guest) => (
                <tr key={guest.id} className="hover:bg-neutral-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-neutral-800">
                    {guest.name}
                  </td>
                  <td className="px-4 py-3 text-neutral-500 font-mono text-xs">
                    {guest.username ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-neutral-500">
                    {guest.invitation_types?.name ?? "—"}
                  </td>
                  {multi ? (
                    eventsToShow.flatMap((ev) => {
                      const part = participationByGuestMatrix[guest.id]?.[ev.id];
                      if (!part) {
                        return [
                          <td key={`${guest.id}-${ev.id}-s`} className="px-4 py-3 text-neutral-300">—</td>,
                          <td key={`${guest.id}-${ev.id}-a`} className="px-4 py-3 text-neutral-300">—</td>,
                          <td key={`${guest.id}-${ev.id}-v`} className="px-4 py-3 text-neutral-300">—</td>,
                        ];
                      }
                      return [
                        <td key={`${guest.id}-${ev.id}-s`} className="px-4 py-3">
                          <RsvpStatusEditor
                            guestId={guest.id}
                            weddingEventId={ev.id}
                            status={part.status}
                          />
                        </td>,
                        <td key={`${guest.id}-${ev.id}-a`} className="px-4 py-3 text-neutral-600">
                          {part.attendees} / {part.max}
                        </td>,
                        <td key={`${guest.id}-${ev.id}-v`} className="px-4 py-3 text-neutral-600">
                          {part.status === "confirmed" && part.vegetarians > 0 ? part.vegetarians : "—"}
                        </td>,
                      ];
                    })
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        {legacyEventId ? (
                          <RsvpStatusEditor
                            guestId={guest.id}
                            weddingEventId={legacyEventId}
                            status={guest.invitation_status as InvitationStatus}
                          />
                        ) : (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-full ${STATUS_COLORS[guest.invitation_status as InvitationStatus]}`}
                          >
                            {STATUS_LABELS[guest.invitation_status as InvitationStatus]}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {guest.number_of_attendees} / {guest.max_attendees}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {guest.invitation_status === "confirmed" && guest.vegetarian_attendees > 0
                          ? guest.vegetarian_attendees
                          : "—"}
                      </td>
                    </>
                  )}
                  <td className="px-4 py-3">
                    <PartyAttendanceEditor
                      guestId={guest.id}
                      weddingEventId={primaryEventId ?? undefined}
                      value={resolveGuestAttendsParty(guest.id, guest.attends_party)}
                    />
                  </td>
                  <td className="px-4 py-3 text-neutral-400 text-xs">
                    {guest.confirmed_at
                      ? new Date(guest.confirmed_at).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : guest.declined_at
                      ? new Date(guest.declined_at).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-neutral-500 max-w-xs truncate">
                    {guest.confirmation_notes ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Stat card ───────────────────────────────────────────────────────────── */

function EventStatCards({
  eventSlug,
  eventName,
  stats,
  filterType,
  filterStatus,
  filterParty,
  showParty = false,
}: {
  eventSlug: string;
  eventName: string;
  stats: EventStatsBundle;
  filterType?: string;
  filterStatus?: string;
  filterParty?: string;
  showParty?: boolean;
}) {
  const current = { type: filterType, status: filterStatus, party: filterParty };

  return (
    <>
      <StatCard
        label={`Confirmaron (${eventName})`}
        value={stats.confirmed}
        accent="green"
        href={buildRsvpHref(current, { type: eventSlug, status: "confirmed", party: null })}
        active={filterType === eventSlug && filterStatus === "confirmed"}
      />
      <StatCard
        label={`Pendientes (${eventName})`}
        value={stats.pending}
        accent="yellow"
        href={buildRsvpHref(current, { type: eventSlug, status: "pending", party: null })}
        active={filterType === eventSlug && filterStatus === "pending"}
      />
      <StatCard
        label={`Declinaron (${eventName})`}
        value={stats.declined}
        accent="red"
        href={buildRsvpHref(current, { type: eventSlug, status: "declined", party: null })}
        active={filterType === eventSlug && filterStatus === "declined"}
      />
      <StatCard
        label={`Asistentes (${eventName})`}
        value={stats.totalAttendees}
        accent="blue"
      />
      <StatCard
        label={`Vegetarianos (${eventName})`}
        value={stats.totalVegetarians}
        accent="green"
      />
      {showParty && (
        <StatCard
          label={`Fiesta (${eventName})`}
          value={stats.totalPartyAttendees}
          accent="blue"
          href={buildRsvpHref(current, {
            type: eventSlug,
            status: null,
            party:
              filterParty === "yes" && filterType === eventSlug ? null : "yes",
          })}
          active={filterParty === "yes" && filterType === eventSlug}
        />
      )}
    </>
  );
}

function RecentConfirmationsCard({
  eventName,
  confirmations,
}: {
  eventName: string;
  confirmations: RecentConfirmation[];
}) {
  const preview = confirmations
    .slice(0, 8)
    .map((c) => c.name)
    .join(" · ");
  const extra =
    confirmations.length > 8 ? ` · +${confirmations.length - 8} más` : "";

  return (
    <div className="rounded-lg border border-neutral-200 bg-white px-4 py-4 text-left">
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
        {eventName}: confirmaciones (48 h)
      </p>
      <p className="mt-1.5 text-2xl font-semibold text-green-600">{confirmations.length}</p>
      <p className="mt-0.5 text-xs text-neutral-500">
        {confirmations.length === 0
          ? "Nadie confirmó en las últimas 48 horas."
          : `${preview}${extra}`}
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
  href,
  active,
}: {
  label: string;
  value: number;
  sub?: string;
  accent?: "green" | "yellow" | "red" | "blue";
  /** Cuando se da, la tarjeta es clicable y filtra la tabla de abajo. */
  href?: string;
  active?: boolean;
}) {
  const valueColors = {
    green: "text-green-600",
    yellow: "text-yellow-600",
    red: "text-red-600",
    blue: "text-blue-600",
  };
  const valueClass = accent ? valueColors[accent] : "text-neutral-900";

  const content = (
    <>
      <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide">
        {label}
      </p>
      <p className={`mt-1.5 text-2xl font-semibold ${valueClass}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-neutral-400">{sub}</p>}
    </>
  );

  const cardClass = cn(
    "block rounded-lg border bg-white px-4 py-4 text-left transition-colors",
    active ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200",
    href && !active && "hover:border-neutral-400"
  );

  if (href) {
    return (
      <a href={href} className={cardClass}>
        {content}
      </a>
    );
  }

  return <div className={cardClass}>{content}</div>;
}

/* ── Filter bar ──────────────────────────────────────────────────────────── */

function FilterPill({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-neutral-900 bg-neutral-900 text-white"
          : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 hover:text-neutral-800"
      )}
    >
      {children}
    </a>
  );
}

function Filters({
  currentStatus,
  currentType,
  currentParty,
  events,
}: {
  currentStatus?: string;
  currentType?: string;
  currentParty?: string;
  events: { slug: string; name: string }[];
}) {
  const typeOptions: { value: string; label: string }[] = [
    { value: "", label: "Todas las bodas" },
    ...events.map((ev) => ({ value: ev.slug, label: ev.name })),
  ];

  const statusOptions: { value: string; label: string }[] = [
    { value: "", label: "Todos los estados" },
    { value: "pending", label: "Pendiente" },
    { value: "confirmed", label: "Confirmado" },
    { value: "declined", label: "Declinado" },
  ];

  const current = { type: currentType, status: currentStatus, party: currentParty };

  return (
    <div className="space-y-3">
      {events.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {typeOptions.map((opt) => (
            <FilterPill
              key={opt.value || "all-types"}
              href={buildRsvpHref(current, { type: opt.value || null })}
              active={(currentType ?? "") === opt.value}
            >
              {opt.label}
            </FilterPill>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {statusOptions.map((opt) => (
          <FilterPill
            key={opt.value || "all-statuses"}
            href={buildRsvpHref(current, { status: opt.value || null })}
            active={(currentStatus ?? "") === opt.value}
          >
            {opt.label}
          </FilterPill>
        ))}

        {(currentStatus || currentType || currentParty) && (
          <a
            href="/admin/rsvp"
            className="ml-1 text-sm text-neutral-400 underline hover:text-neutral-600"
          >
            Limpiar
          </a>
        )}
      </div>
    </div>
  );
}
