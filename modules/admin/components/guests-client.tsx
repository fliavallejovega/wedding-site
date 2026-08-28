"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  guestInvitedToEvent,
  listAddCandidates,
  listGuestsInvitedToAllEvents,
  type GuestParticipationMap,
} from "@/lib/wedding-events/guest-invited";
import { scopeGuestsByEventFilter } from "@/lib/wedding-events/guest-stats";
import {
  extendParticipationMap,
  resolveGuestRsvpStatus,
} from "@/lib/wedding-events/rsvp-dashboard";
import type { InvitationStatus } from "@/types/database";
import dynamic from "next/dynamic";
import { GuestsMealTable } from "./guests-meal-table";
import { fetchGuestMealTabData } from "@/modules/admin/actions/fetch-guest-meal-tab";
import type { AdminGuestMealRow } from "@/modules/admin/queries/guest-meal-choices";

const GuestsTable = dynamic(
  () => import("./guests-table").then((m) => m.GuestsTable),
  {
    loading: () => (
      <div className="rounded-lg border border-neutral-200 bg-white px-4 py-12 text-center text-sm text-neutral-500">
        Cargando tabla…
      </div>
    ),
  }
);

export type { GuestParticipationMap };

type ParticipationRsvpRow = {
  guest_id: string;
  wedding_event_id: string;
  invited: boolean;
  rsvp_status?: InvitationStatus | null;
  number_of_attendees?: number | null;
};

type GuestRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  side: string | null;
  active: boolean;
  approval_status: string;
  invitation_status: string;
  invitation_type_id: string | null;
  username: string | null;
  credentials_generated_at: string | null;
  invitation_sent_at: string | null;
  invitation_email_delivered_at: string | null;
  invitation_email_opened_at: string | null;
  whatsapp_sent_at: string | null;
  created_at: string;
  family_group: string | null;
  family_group_id: string | null;
  is_family_primary: boolean;
  is_vegetarian: boolean | null;
  number_of_attendees: number;
  max_attendees: number;
  confirmation_notes?: string | null;
};

function resolveDisplayRsvp(
  guest: GuestRow,
  displayEventId: string | null,
  participationRsvp: ReturnType<typeof extendParticipationMap>,
  primaryEventId: string | null
): InvitationStatus {
  if (!displayEventId) {
    return guest.invitation_status as InvitationStatus;
  }
  return resolveGuestRsvpStatus(
    guest,
    displayEventId,
    participationRsvp,
    primaryEventId
  );
}

interface WeddingEventOption {
  id: string;
  slug: string;
  name: string;
  is_primary?: boolean;
}

interface Filters {
  status?: string;
  side?: string;
  type?: string;
  seating?: string;
  search?: string;
  event?: string;
  rsvp?: string;
}

interface Props {
  guests: GuestRow[];
  typeMap: Record<string, { name: string; slug: string }>;
  invitationTypes: { id: string; slug: string; name: string }[];
  tableAssignmentMap: Record<string, { tableNumber: number | null; tableName: string }>;
  assignedGuestIds: string[];
  existingGroups: string[];
  initialFilters: Filters;
  weddingEvents?: WeddingEventOption[];
  participationByGuest?: GuestParticipationMap;
  participationRsvpRows?: ParticipationRsvpRow[];
}

const FILTER_TABS = [
  { label: "Todos", param: "status", value: "all" },
  { label: "Rev. pendiente", param: "status", value: "pending" },
  { label: "Acceso aprob.", param: "status", value: "approved" },
  { label: "Rechazados", param: "status", value: "rejected" },
  { label: "RSVP pend.", param: "rsvp", value: "pending" },
  { label: "RSVP confirm.", param: "rsvp", value: "confirmed" },
  { label: "Novio", param: "side", value: "novio" },
  { label: "Novia", param: "side", value: "novia" },
  { label: "Sin mesa", param: "seating", value: "sin_mesa" },
  { label: "Con mesa", param: "seating", value: "con_mesa" },
] as const;

const FILTER_LABELS: Record<string, Record<string, string>> = {
  status: {
    pending: "Revisión pendiente",
    approved: "Acceso aprobado",
    rejected: "Rechazados",
  },
  rsvp: {
    pending: "RSVP sin confirmar",
    confirmed: "RSVP confirmado",
    declined: "RSVP declinó",
  },
  side:    { novio: "Novio", novia: "Novia" },
  seating: { sin_mesa: "Sin mesa", con_mesa: "Con mesa" },
  type:    {},
  event:   { both: "Ambas bodas" },
};

function guestMatchesSearch(g: GuestRow, raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  const hay = (s: string | null | undefined) => (s ?? "").toLowerCase().includes(q);
  return (
    hay(g.name) ||
    hay(g.email) ||
    hay(g.phone) ||
    hay(g.family_group) ||
    hay(g.username)
  );
}

export function GuestsClient({
  guests,
  typeMap,
  invitationTypes,
  tableAssignmentMap,
  assignedGuestIds,
  existingGroups,
  initialFilters,
  weddingEvents = [],
  participationByGuest = {},
  participationRsvpRows = [],
}: Props) {
  const router = useRouter();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [view, setView] = useState<"list" | "menu">("list");
  const [mealRows, setMealRows] = useState<AdminGuestMealRow[]>([]);
  const [mealSummaryByGuestId, setMealSummaryByGuestId] = useState<Record<string, string | null>>({});
  const [mealLoading, setMealLoading] = useState(false);
  const [mealLoaded, setMealLoaded] = useState(false);

  const loadMealTab = useCallback(async () => {
    if (mealLoaded || mealLoading) return;
    setMealLoading(true);
    try {
      const data = await fetchGuestMealTabData();
      setMealRows(data.mealRows);
      setMealSummaryByGuestId(data.mealSummaryByGuestId);
      setMealLoaded(true);
    } finally {
      setMealLoading(false);
    }
  }, [mealLoaded, mealLoading]);

  useEffect(() => {
    if (view === "menu") {
      void loadMealTab();
    }
  }, [view, loadMealTab]);

  const assignedSet = useMemo(() => new Set(assignedGuestIds), [assignedGuestIds]);
  const multiEvent = weddingEvents.length > 0;
  const primaryEvent = useMemo(
    () => weddingEvents.find((e) => e.is_primary) ?? weddingEvents[0] ?? null,
    [weddingEvents]
  );
  const primaryEventId = primaryEvent?.id ?? null;

  const participationRsvp = useMemo(
    () => extendParticipationMap(participationByGuest, participationRsvpRows),
    [participationByGuest, participationRsvpRows]
  );

  const eventFilterTabs = useMemo(() => {
    if (!multiEvent) return [];
    const tabs: { label: string; value: string }[] = weddingEvents.map((e) => ({
      label: e.name,
      value: e.slug,
    }));
    if (weddingEvents.length >= 2) {
      tabs.push({ label: "Ambas bodas", value: "both" });
    }
    return tabs;
  }, [multiEvent, weddingEvents]);

  const targetEvent = useMemo(() => {
    if (!filters.event || filters.event === "both" || !multiEvent) return null;
    return weddingEvents.find((e) => e.slug === filters.event) ?? null;
  }, [filters.event, multiEvent, weddingEvents]);

  const displayEventId = useMemo(() => {
    if (!multiEvent) return null;
    return targetEvent?.id ?? primaryEventId;
  }, [multiEvent, targetEvent, primaryEventId]);

  const eventScopedGuests = useMemo(() => {
    if (!multiEvent || !filters.event || filters.event === "all") return guests;
    return scopeGuestsByEventFilter(
      guests,
      filters.event,
      weddingEvents,
      participationByGuest
    );
  }, [guests, filters.event, multiEvent, weddingEvents, participationByGuest]);

  function syncFiltersToUrl(next: Filters) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (!value || value === "all") continue;
      if (key === "search" && !String(value).trim()) continue;
      params.set(key, value);
    }
    const qs = params.toString();
    router.replace(qs ? `/admin/guests?${qs}` : "/admin/guests", { scroll: false });
  }

  // ── In-memory filtering ──────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = guests;

    if (filters.status && filters.status !== "all") {
      list = list.filter((g) => g.approval_status === filters.status);
    }
    if (filters.rsvp && filters.rsvp !== "all") {
      list = list.filter(
        (g) =>
          resolveDisplayRsvp(g, displayEventId, participationRsvp, primaryEventId) ===
          filters.rsvp
      );
    }
    if (filters.side && filters.side !== "all") {
      list = list.filter((g) => g.side === filters.side);
    }
    if (filters.type && filters.type !== "all") {
      list = list.filter(
        (g) => g.invitation_type_id && typeMap[g.invitation_type_id]?.slug === filters.type
      );
    }
    if (filters.seating === "sin_mesa") {
      list = list.filter((g) => !assignedSet.has(g.id));
    } else if (filters.seating === "con_mesa") {
      list = list.filter((g) => assignedSet.has(g.id));
    }
    if (filters.search?.trim()) {
      list = list.filter((g) => guestMatchesSearch(g, filters.search!));
    }
    if (filters.event && filters.event !== "all" && multiEvent) {
      if (filters.event === "both" && weddingEvents.length >= 2) {
        list = listGuestsInvitedToAllEvents(
          list,
          weddingEvents,
          participationByGuest
        );
      } else {
        const ev = weddingEvents.find((e) => e.slug === filters.event);
        if (ev) {
          list = list.filter((g) =>
            guestInvitedToEvent(g.id, ev.id, participationByGuest, primaryEventId)
          );
        }
      }
    }

    // Group by family_group
    const groupedMap = new Map<string, typeof list>();
    const ungrouped: typeof list = [];
    for (const g of list) {
      if (g.family_group) {
        const bucket = groupedMap.get(g.family_group) ?? [];
        bucket.push(g);
        groupedMap.set(g.family_group, bucket);
      } else {
        ungrouped.push(g);
      }
    }
    const sortedGroups = [...groupedMap.entries()]
      .map(([, members]) => members.sort((a, b) => b.created_at.localeCompare(a.created_at)))
      .sort((a, b) => b[0].created_at.localeCompare(a[0].created_at));

    return [...sortedGroups.flat(), ...ungrouped];
  }, [
    guests,
    filters,
    typeMap,
    assignedSet,
    multiEvent,
    weddingEvents,
    participationByGuest,
    primaryEventId,
    displayEventId,
    participationRsvp,
  ]);

  const sourceEvent = useMemo(() => {
    if (!targetEvent || weddingEvents.length < 2 || !primaryEvent) return null;
    if (targetEvent.is_primary || targetEvent.id === primaryEvent.id) return null;
    return primaryEvent;
  }, [targetEvent, weddingEvents, primaryEvent]);

  const otherEvent = useMemo(() => {
    if (!targetEvent || weddingEvents.length < 2) return null;
    return weddingEvents.find((e) => e.id !== targetEvent.id) ?? null;
  }, [targetEvent, weddingEvents]);

  const addCandidates = useMemo(() => {
    if (!targetEvent || !sourceEvent) return [];

    let list = listAddCandidates(
      guests,
      sourceEvent.id,
      targetEvent.id,
      participationByGuest,
      primaryEventId
    );

    if (filters.status && filters.status !== "all") {
      list = list.filter((g) => g.approval_status === filters.status);
    }
    if (filters.rsvp && filters.rsvp !== "all") {
      list = list.filter(
        (g) =>
          resolveDisplayRsvp(g, displayEventId, participationRsvp, primaryEventId) ===
          filters.rsvp
      );
    }
    if (filters.side && filters.side !== "all") {
      list = list.filter((g) => g.side === filters.side);
    }
    if (filters.type && filters.type !== "all") {
      list = list.filter(
        (g) => g.invitation_type_id && typeMap[g.invitation_type_id]?.slug === filters.type
      );
    }
    if (filters.seating === "sin_mesa") {
      list = list.filter((g) => !assignedSet.has(g.id));
    } else if (filters.seating === "con_mesa") {
      list = list.filter((g) => assignedSet.has(g.id));
    }
    if (filters.search?.trim()) {
      list = list.filter((g) => guestMatchesSearch(g, filters.search!));
    }

    return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [
    guests,
    targetEvent,
    sourceEvent,
    participationByGuest,
    filters,
    typeMap,
    assignedSet,
    primaryEventId,
    displayEventId,
    participationRsvp,
  ]);

  // ── Active (non-default) filters for chips ───────────────────────────────
  const activeChips = useMemo(() => {
    const chips: { param: string; value: string; label: string }[] = [];
    for (const [param, value] of Object.entries(filters)) {
      if (!value || value === "all") continue;
      if (param === "search" && !String(value).trim()) continue;
      const label =
        FILTER_LABELS[param]?.[value] ??
        (param === "type"
          ? invitationTypes.find((t) => t.slug === value)?.name ?? value
          : param === "event"
            ? (value === "both"
                ? "Ambas bodas"
                : weddingEvents.find((e) => e.slug === value)?.name ?? value)
            : param === "search"
            ? `Búsqueda: ${String(value).length > 32 ? `${String(value).slice(0, 32)}…` : value}`
            : value);
      chips.push({ param, value, label });
    }
    return chips;
  }, [filters, invitationTypes, weddingEvents]);

  function buildNextFilters(prev: Filters, param: string, value: string): Filters {
    const next = { ...prev };
    if (value === "all") {
      delete next[param as keyof Filters];
    } else {
      (next as Record<string, string>)[param] = value;
    }
    return next;
  }

  function applyFilters(next: Filters) {
    setFilters(next);
    syncFiltersToUrl(next);
  }

  function setFilter(param: string, value: string) {
    applyFilters(buildNextFilters(filters, param, value));
  }

  function clearFilter(param: string) {
    const next = { ...filters };
    delete next[param as keyof Filters];
    applyFilters(next);
  }

  function clearAll() {
    applyFilters({});
  }

  const isFiltered = filtered.length !== guests.length;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setView("list")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
            view === "list"
              ? "bg-emerald-700 text-white"
              : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
          )}
        >
          Lista
        </button>
        <button
          type="button"
          onClick={() => setView("menu")}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
            view === "menu"
              ? "bg-emerald-700 text-white"
              : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
          )}
        >
          Menú
        </button>
      </div>

      {view === "menu" ? (
        mealLoading && !mealLoaded ? (
          <div className="rounded-lg border border-neutral-200 bg-white px-4 py-12 text-center text-sm text-neutral-500">
            Cargando menús…
          </div>
        ) : (
          <GuestsMealTable rows={mealRows} />
        )
      ) : (
        <>
      {/* Search + invitation type */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="relative w-full min-w-0 sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            aria-hidden
          />
          <input
            type="search"
            enterKeyHint="search"
            placeholder="Buscar por nombre, correo, teléfono, usuario o grupo…"
            value={filters.search ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              setFilters((prev) => {
                const next = { ...prev };
                if (!v.trim()) delete next.search;
                else next.search = v;
                return next;
              });
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const v = e.currentTarget.value;
                const next = { ...filters };
                if (!v.trim()) delete next.search;
                else next.search = v;
                applyFilters(next);
              }
            }}
            className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-9 text-sm text-neutral-900 placeholder:text-neutral-400 shadow-sm focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-200"
          />
          {(filters.search ?? "").length > 0 && (
            <button
              type="button"
              onClick={() => clearFilter("search")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor="guest-type-filter" className="text-xs font-medium whitespace-nowrap text-neutral-500">
            Tipo de invitación
          </label>
          <select
            id="guest-type-filter"
            value={filters.type && filters.type !== "all" ? filters.type : ""}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) clearFilter("type");
              else setFilter("type", v);
            }}
            className="min-w-[10rem] rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-sm text-neutral-800 shadow-sm focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-200"
          >
            <option value="">Todos los tipos</option>
            {invitationTypes.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {multiEvent && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">Boda / evento</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => clearFilter("event")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                !filters.event
                  ? "bg-emerald-700 text-white"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
              )}
            >
              Todos los eventos
            </button>
            {eventFilterTabs.map(({ label, value }) => {
              const isActive = filters.event === value;
              return (
                <button
                  key={`event-${value}`}
                  type="button"
                  onClick={() => setFilter("event", value)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    isActive
                      ? "bg-emerald-700 text-white"
                      : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map(({ label, param, value }) => {
          const current = (filters as Record<string, string>)[param];
          const isActive = current === value || (value === "all" && !current);
          return (
            <button
              key={`${param}-${value}`}
              onClick={() => setFilter(param, value)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                isActive
                  ? "bg-neutral-900 text-white"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Active filter chips + count */}
      {(activeChips.length > 0 || isFiltered) && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.length > 0 && (
            <span className="text-xs font-medium text-neutral-400">Filtros activos:</span>
          )}
          {activeChips.map(({ param, value, label }) => (
            <span
              key={`${param}-${String(value).slice(0, 40)}`}
              className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white"
            >
              {label}
              <button
                type="button"
                onClick={() => clearFilter(param)}
                className="ml-0.5 rounded-full p-0.5 transition-colors hover:bg-white/20"
                aria-label={`Quitar filtro ${label}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {activeChips.length > 1 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-xs text-neutral-400 underline underline-offset-2 transition-colors hover:text-neutral-700"
            >
              Limpiar todo
            </button>
          )}
          <span className="text-xs text-neutral-400 sm:ml-1">
            {isFiltered
              ? `Mostrando ${filtered.length} de ${guests.length}`
              : activeChips.length > 0
                ? `— ${filtered.length} resultado${filtered.length !== 1 ? "s" : ""}`
                : null}
          </span>
        </div>
      )}

      {/* Table */}
      {targetEvent && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3 space-y-1">
          <p className="text-sm font-semibold text-emerald-900">
            Invitados en {targetEvent.name} ({eventScopedGuests.length})
          </p>
          <p className="text-xs text-emerald-800/80">
            {sourceEvent
              ? `Lista de quienes ya están invitados a ${targetEvent.name}. Abajo puedes añadir invitados desde ${sourceEvent.name} que aún no estén en este evento.`
              : `Lista de quienes están invitados a ${targetEvent.name}.`}
          </p>
        </div>
      )}
      <GuestsTable
        guests={filtered}
        typeMap={typeMap}
        invitationTypes={invitationTypes}
        tableAssignmentMap={tableAssignmentMap}
        assignedGuestIds={assignedGuestIds}
        existingGroups={existingGroups}
        displayEventId={displayEventId}
        primaryEventId={primaryEventId}
        participationRsvp={participationRsvp}
        mealSummaryByGuestId={mealSummaryByGuestId}
        participationByGuest={participationByGuest}
        weddingEvents={weddingEvents}
        eventInvite={
          targetEvent && otherEvent
            ? {
                sourceEventId: targetEvent.id,
                sourceEventName: targetEvent.name,
                targetEventId: otherEvent.id,
                targetEventName: otherEvent.name,
                showAdd: true,
                showMove: true,
              }
            : undefined
        }
      />

      {targetEvent && sourceEvent && (
        <div className="space-y-3 border-t border-neutral-200 pt-6">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              Añadir desde {sourceEvent.name}
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              {addCandidates.length > 0
                ? `${addCandidates.length} invitado${addCandidates.length !== 1 ? "s" : ""} de ${sourceEvent.name} aún no están en ${targetEvent.name}. Selecciona y añádelos.`
                : `No hay candidatos: todos los invitados de ${sourceEvent.name} ya están en ${targetEvent.name}, o no hay invitados en ${sourceEvent.name}.`}
            </p>
          </div>
          {addCandidates.length > 0 && (
          <GuestsTable
            guests={addCandidates}
            typeMap={typeMap}
            invitationTypes={invitationTypes}
            tableAssignmentMap={tableAssignmentMap}
            assignedGuestIds={assignedGuestIds}
            existingGroups={existingGroups}
            displayEventId={displayEventId}
            primaryEventId={primaryEventId}
            participationRsvp={participationRsvp}
            mealSummaryByGuestId={mealSummaryByGuestId}
            participationByGuest={participationByGuest}
            weddingEvents={weddingEvents}
            eventInvite={{
              targetEventId: targetEvent.id,
              sourceEventId: sourceEvent.id,
              targetEventName: targetEvent.name,
              sourceEventName: sourceEvent.name,
              showAdd: true,
              showMove: true,
            }}
            bulkAddAllCandidates
          />
          )}
        </div>
      )}
        </>
      )}
    </>
  );
}
