"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronDown,
  Star,
  Pencil,
  Check,
  X,
  UserMinus,
  Users,
  UserX,
  Plus,
  UserPlus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  setFamilyPrimaryAction,
  removeMemberFromGroupAction,
  renameFamilyGroupAction,
  createFamilyGroupAction,
  assignGuestToFamilyGroupAction,
  addMemberToGroupAction,
  deleteFamilyGroupAction,
} from "@/modules/admin/actions/family-groups";
import type {
  AdminFamilyGroup,
  AdminFamilyGroupMember,
  UngroupedGuest,
  WeddingEventOption,
} from "@/modules/admin/queries/family-groups";
import type { InvitationType } from "@/types";
import {
  GuestParticipationFields,
  type ParticipationFormState,
} from "@/modules/admin/components/guest-participation-fields";
import type { WeddingEvent } from "@/lib/wedding-events/types";
// ─── RSVP helpers ────────────────────────────────────────────────────────────

const RSVP_LABEL: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinó",
};

const RSVP_TEXT: Record<string, string> = {
  pending: "text-neutral-400",
  confirmed: "text-emerald-600",
  declined: "text-red-500",
};

const RSVP_BADGE: Record<string, string> = {
  pending: "bg-neutral-100 text-neutral-500",
  confirmed: "bg-emerald-100 text-emerald-700",
  declined: "bg-red-100 text-red-600",
};

type GuestLike = AdminFamilyGroupMember | UngroupedGuest;

/** RSVP for the selected event, or fallback to legacy invitation_status. */
function resolveRsvp(guest: GuestLike, selectedEventId: string | null) {
  if (selectedEventId) {
    const ev = guest.eventRsvp.find((e) => e.eventId === selectedEventId);
    if (!ev) return { status: "not_invited", label: "No invitado" };
    return { status: ev.rsvpStatus, label: RSVP_LABEL[ev.rsvpStatus] ?? ev.rsvpStatus };
  }
  const s = guest.invitation_status;
  return { status: s, label: RSVP_LABEL[s] ?? s };
}

/** True when the guest is invited to the given event. */
function invitedToEvent(guest: GuestLike, eventId: string): boolean {
  return guest.eventRsvp.some((e) => e.eventId === eventId && e.invited);
}

// ─── RsvpDisplay ─────────────────────────────────────────────────────────────

function RsvpDisplay({
  guest,
  selectedEventId,
  events,
}: {
  guest: GuestLike;
  selectedEventId: string | null;
  events: WeddingEventOption[];
}) {
  // Specific event selected → one label
  if (selectedEventId) {
    const { status, label } = resolveRsvp(guest, selectedEventId);
    return (
      <span className={cn("text-xs", RSVP_TEXT[status] ?? "text-neutral-400")}>{label}</span>
    );
  }

  // "Todas las bodas" with multiple events → badge per event
  if (events.length > 1 && guest.eventRsvp.length > 0) {
    return (
      <span className="flex flex-wrap gap-1">
        {guest.eventRsvp.map((ev) => (
          <span
            key={ev.eventId}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium",
              RSVP_BADGE[ev.rsvpStatus] ?? "bg-neutral-100 text-neutral-500"
            )}
          >
            <span className="max-w-[80px] truncate">{ev.eventName}</span>
            <span>·</span>
            <span>{RSVP_LABEL[ev.rsvpStatus] ?? ev.rsvpStatus}</span>
          </span>
        ))}
      </span>
    );
  }

  // Single event or no participation rows → legacy status
  const s = guest.invitation_status;
  return (
    <span className={cn("text-xs", RSVP_TEXT[s] ?? "text-neutral-400")}>
      {RSVP_LABEL[s] ?? s}
    </span>
  );
}

// ─── GroupRow ─────────────────────────────────────────────────────────────────

function GroupRow({
  group,
  ungrouped,
  invitationTypes,
  selectedEventId,
  events,
}: {
  group: AdminFamilyGroup;
  ungrouped: UngroupedGuest[];
  invitationTypes: InvitationType[];
  selectedEventId: string | null;
  events: WeddingEventOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState(group.name);
  const [newMemberName, setNewMemberName] = useState("");
  const [invitationTypeId, setInvitationTypeId] = useState(invitationTypes[0]?.id ?? "");
  const [assignGuestId, setAssignGuestId] = useState("");

  const participationInitial = useMemo((): ParticipationFormState => {
    const state: ParticipationFormState = {};
    for (const ev of events) {
      const invited = group.members.some((m) =>
        m.eventRsvp.some((er) => er.eventId === ev.id)
      );
      state[ev.id] = {
        invited: invited || (ev.is_primary && group.members.length === 0),
        max_attendees: 1,
      };
    }
    return state;
  }, [group.members, events]);

  const weddingEventsForForm: WeddingEvent[] = useMemo(
    () =>
      events.map((ev) => ({
        id: ev.id,
        slug: ev.slug,
        name: ev.name,
        description: null,
        event_type: ev.slug,
        event_date: null,
        event_time: null,
        venue_name: null,
        venue_address: null,
        venue_latitude: null,
        venue_longitude: null,
        sort_order: 0,
        is_primary: ev.is_primary,
        is_active: true,
        created_at: "",
        updated_at: "",
      })),
    [events]
  );

  function submitNewMember(form: HTMLFormElement) {
    const fd = new FormData(form);
    fd.set("name", newMemberName.trim());
    fd.set("invitation_type_id", invitationTypeId);
    run(async () => {
      const res = await addMemberToGroupAction(group.id, fd);
      if ("success" in res) {
        setNewMemberName("");
        form.reset();
      }
      return res;
    }, "Miembro añadido al grupo.");
  }

  function run(action: () => Promise<{ error?: string; success?: true }>, successMsg: string) {
    startTransition(async () => {
      const res = await action();
      if (res && "error" in res && res.error) {
        toast.error(res.error);
      } else {
        toast.success(successMsg);
        router.refresh();
      }
    });
  }

  // When an event filter is active, only show members invited to that event
  const visibleMembers = selectedEventId
    ? group.members.filter((m) => invitedToEvent(m, selectedEventId))
    : group.members;

  const primary = group.members.find((m) => m.is_family_primary);
  const totalCount = group.members.length;
  const visibleCount = visibleMembers.length;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-neutral-50 transition-colors"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-neutral-900">{group.name}</span>
            <span className="text-xs text-neutral-400">
              {visibleCount !== totalCount
                ? `${visibleCount} de ${totalCount} miembro${totalCount !== 1 ? "s" : ""}`
                : `${totalCount} ${totalCount === 1 ? "miembro" : "miembros"}`}
            </span>
            {primary && (
              <span className="text-xs text-neutral-500">
                · Titular:{" "}
                <span className="font-medium text-neutral-700">{primary.name}</span>
              </span>
            )}
            {!primary && totalCount > 0 && (
              <span className="text-xs text-amber-600 font-medium">· Sin titular</span>
            )}
          </div>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="border-t border-neutral-100 px-4 pb-4 pt-3 space-y-3">
          {/* Rename + delete */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {renaming ? (
                <>
                  <Input
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="h-8 text-sm max-w-[240px]"
                    disabled={isPending}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        run(() => renameFamilyGroupAction(group.id, renameDraft), "Grupo renombrado.");
                        setRenaming(false);
                      }
                      if (e.key === "Escape") { setRenameDraft(group.name); setRenaming(false); }
                    }}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isPending || !renameDraft.trim()}
                    onClick={() => {
                      run(() => renameFamilyGroupAction(group.id, renameDraft), "Grupo renombrado.");
                      setRenaming(false);
                    }}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setRenameDraft(group.name); setRenaming(false); }}>
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="ghost" className="text-neutral-500 h-7 px-2 text-xs" onClick={() => setRenaming(true)}>
                  <Pencil className="h-3 w-3 mr-1" />
                  Renombrar grupo
                </Button>
              )}
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7 px-2 text-xs shrink-0"
              disabled={isPending}
              onClick={() => {
                const msg = totalCount > 0
                  ? `¿Eliminar el grupo "${group.name}"? Los ${totalCount} miembro${totalCount === 1 ? "" : "s"} quedarán sin grupo.`
                  : `¿Eliminar el grupo "${group.name}"?`;
                if (!confirm(msg)) return;
                run(() => deleteFamilyGroupAction(group.id), "Grupo eliminado.");
              }}
            >
              <Trash2 className="h-3 w-3 mr-1" />
              Eliminar grupo
            </Button>
          </div>

          {/* Members filtered by event */}
          {visibleCount === 0 ? (
            <p className="text-sm text-neutral-400 italic">
              {selectedEventId
                ? "Ningún miembro de este grupo está invitado a esta boda."
                : "Sin miembros asignados."}
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleMembers.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-md bg-neutral-50 border border-neutral-100 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {m.is_family_primary && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                      <Link
                        href={`/admin/guests/${m.id}`}
                        className="text-sm font-medium text-neutral-800 hover:underline truncate"
                      >
                        {m.name}
                      </Link>
                      {m.is_family_primary && (
                        <span className="text-[10px] uppercase font-semibold tracking-wide text-amber-600">
                          Titular
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <RsvpDisplay guest={m} selectedEventId={selectedEventId} events={events} />
                      {m.username && <span className="text-xs text-neutral-400">@{m.username}</span>}
                      {m.email && <span className="text-xs text-neutral-400 truncate max-w-[180px]">{m.email}</span>}
                    </div>
                  </div>
                  {!m.is_family_primary && (
                    <div className="flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={isPending}
                        title="Designar como titular"
                        onClick={() => run(() => setFamilyPrimaryAction(m.id, group.id), `${m.name} es ahora el titular.`)}
                      >
                        <Star className="h-3 w-3 mr-1" />
                        Titular
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:border-red-300"
                        disabled={isPending}
                        title="Quitar del grupo"
                        onClick={() => run(() => removeMemberFromGroupAction(m.id), `${m.name} removido del grupo.`)}
                      >
                        <UserMinus className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Add member — always visible */}
          <div className="border-t border-neutral-100 pt-3 space-y-3">
            <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Añadir miembro</p>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newMemberName.trim() || !invitationTypeId) return;
                submitNewMember(e.currentTarget);
              }}
            >
            <div className="flex flex-wrap gap-2 items-end">
              <Input
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Nombre del nuevo invitado"
                className="h-8 text-sm flex-1 min-w-[160px]"
                disabled={isPending || invitationTypes.length === 0}
                name="name"
              />
              {invitationTypes.length > 1 ? (
                <select
                  value={invitationTypeId}
                  onChange={(e) => setInvitationTypeId(e.target.value)}
                  disabled={isPending}
                  className="h-8 rounded-md border border-neutral-200 bg-white px-2 text-sm min-w-[120px]"
                >
                  {invitationTypes.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              ) : (
                <input type="hidden" name="invitation_type_id" value={invitationTypeId} />
              )}
              <Button
                type="submit"
                size="sm"
                disabled={isPending || !newMemberName.trim() || !invitationTypeId}
              >
                <UserPlus className="h-3.5 w-3.5 mr-1" />
                Crear
              </Button>
            </div>
            {events.length > 1 && (
              <GuestParticipationFields
                key={group.id}
                events={weddingEventsForForm}
                initial={participationInitial}
                defaultMaxAttendees={1}
              />
            )}
            </form>
            {ungrouped.length > 0 && (
              <div className="flex flex-wrap gap-2 items-end">
                <select
                  value={assignGuestId}
                  onChange={(e) => setAssignGuestId(e.target.value)}
                  disabled={isPending}
                  className="h-8 flex-1 min-w-[180px] rounded-md border border-neutral-200 bg-white px-2 text-sm"
                >
                  <option value="">Asignar invitado existente…</option>
                  {ungrouped.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending || !assignGuestId}
                  onClick={() =>
                    run(async () => {
                      const res = await assignGuestToFamilyGroupAction(assignGuestId, group.id);
                      if ("success" in res) setAssignGuestId("");
                      return res;
                    }, "Invitado asignado al grupo.")
                  }
                >
                  <Users className="h-3.5 w-3.5 mr-1" />
                  Asignar
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── UngroupedRow ─────────────────────────────────────────────────────────────

function UngroupedRow({
  guest,
  groups,
  selectedEventId,
  events,
}: {
  guest: UngroupedGuest;
  groups: { id: string; name: string }[];
  selectedEventId: string | null;
  events: WeddingEventOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"idle" | "assign" | "new">("idle");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [newGroupName, setNewGroupName] = useState("");

  function run(action: () => Promise<{ error?: string; success?: true }>, successMsg: string) {
    startTransition(async () => {
      const res = await action();
      if (res && "error" in res && res.error) {
        toast.error(res.error);
      } else {
        toast.success(successMsg);
        setMode("idle");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <Link
            href={`/admin/guests/${guest.id}`}
            className="text-sm font-medium text-neutral-800 hover:underline"
          >
            {guest.name}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <RsvpDisplay guest={guest} selectedEventId={selectedEventId} events={events} />
            {guest.username && <span className="text-xs text-neutral-400">@{guest.username}</span>}
            {guest.email && <span className="text-xs text-neutral-400 truncate max-w-[200px]">{guest.email}</span>}
            {guest.phone && <span className="text-xs text-neutral-400">{guest.phone}</span>}
          </div>
        </div>
        {mode === "idle" && (
          <div className="flex shrink-0 gap-1">
            {groups.length > 0 && (
              <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setMode("assign")}>
                <Users className="h-3 w-3 mr-1" />
                Asignar
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setMode("new")}>
              <Plus className="h-3 w-3 mr-1" />
              Nuevo grupo
            </Button>
          </div>
        )}
      </div>

      {mode === "assign" && (
        <div className="flex flex-wrap gap-2 items-center border-t border-neutral-100 pt-2">
          <select
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="flex-1 min-w-[160px] rounded-md border border-neutral-200 bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-300"
          >
            <option value="">Selecciona un grupo…</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <Button
            size="sm"
            disabled={isPending || !selectedGroupId}
            onClick={() => run(() => assignGuestToFamilyGroupAction(guest.id, selectedGroupId), "Invitado asignado al grupo.")}
          >
            Asignar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>Cancelar</Button>
        </div>
      )}

      {mode === "new" && (
        <div className="flex flex-wrap gap-2 items-center border-t border-neutral-100 pt-2">
          <Input
            placeholder="Nombre del grupo (ej. Familia López)"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            className="h-8 text-sm flex-1 min-w-[180px]"
            disabled={isPending}
            onKeyDown={(e) => e.key === "Escape" && setMode("idle")}
          />
          <Button
            size="sm"
            disabled={isPending || !newGroupName.trim()}
            onClick={() =>
              run(async () => {
                const created = await createFamilyGroupAction(newGroupName.trim());
                if ("error" in created) return created;
                if (!created.id) return { error: "No se pudo crear el grupo." };
                setNewGroupName("");
                return assignGuestToFamilyGroupAction(guest.id, created.id, { isPrimary: true });
              }, "Grupo creado e invitado asignado como titular.")
            }
          >
            Crear y asignar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>Cancelar</Button>
        </div>
      )}
    </div>
  );
}

// ─── FamilyGroupsManager ──────────────────────────────────────────────────────

interface FamilyGroupsManagerProps {
  groups: AdminFamilyGroup[];
  ungrouped: UngroupedGuest[];
  invitationTypes: InvitationType[];
  events: WeddingEventOption[];
}

export function FamilyGroupsManager({ groups, ungrouped, invitationTypes, events }: FamilyGroupsManagerProps) {
  const [search, setSearch] = useState("");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const groupOptions = groups.map((g) => ({ id: g.id, name: g.name }));

  const filteredGroups = useMemo(() => {
    let list = groups;
    // Event filter: exclude groups with no members in this event
    if (selectedEventId) {
      list = list.filter((g) =>
        g.members.some((m) => invitedToEvent(m, selectedEventId))
      );
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (g) => g.name.toLowerCase().includes(q) || g.members.some((m) => m.name.toLowerCase().includes(q))
      );
    }
    return list;
  }, [groups, selectedEventId, search, events]);

  const filteredUngrouped = useMemo(() => {
    let list = ungrouped;
    if (selectedEventId) {
      list = list.filter((g) => invitedToEvent(g, selectedEventId));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((g) => g.name.toLowerCase().includes(q));
    }
    return list;
  }, [ungrouped, selectedEventId, search, events]);

  const statsMembers = useMemo(() => {
    if (!selectedEventId) return groups.reduce((acc, g) => acc + g.members.length, 0);
    return groups.reduce(
      (acc, g) => acc + g.members.filter((m) => invitedToEvent(m, selectedEventId)).length,
      0
    );
  }, [groups, selectedEventId, events]);

  const statsUngrouped = useMemo(() => {
    if (!selectedEventId) return ungrouped.length;
    return ungrouped.filter((g) => invitedToEvent(g, selectedEventId)).length;
  }, [ungrouped, selectedEventId]);

  const statsNoTitular = useMemo(
    () => groups.filter((g) => g.members.length > 0 && !g.members.some((m) => m.is_family_primary)).length,
    [groups]
  );

  const noResults = filteredGroups.length === 0 && filteredUngrouped.length === 0;
  const selectedEventName = events.find((e) => e.id === selectedEventId)?.name ?? null;

  return (
    <div className="space-y-6">
      {/* Event selector */}
      {events.length > 1 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Filtrar por boda</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedEventId(null)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                selectedEventId === null
                  ? "bg-neutral-900 text-white"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
              )}
            >
              Todas las bodas
            </button>
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedEventId(ev.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                  selectedEventId === ev.id
                    ? "bg-emerald-700 text-white"
                    : "bg-white border border-neutral-200 text-neutral-600 hover:border-neutral-400"
                )}
              >
                {ev.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="flex flex-wrap gap-4">
        <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 min-w-[130px]">
          <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Grupos</p>
          <p className="text-2xl font-bold text-neutral-900 mt-1">{filteredGroups.length}</p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 min-w-[130px]">
          <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">En grupo</p>
          <p className="text-2xl font-bold text-neutral-900 mt-1">{statsMembers}</p>
        </div>
        <div className={cn("rounded-lg border px-4 py-3 min-w-[130px]", statsUngrouped > 0 ? "border-amber-200 bg-amber-50" : "border-neutral-200 bg-white")}>
          <p className={cn("text-xs font-medium uppercase tracking-wide", statsUngrouped > 0 ? "text-amber-700" : "text-neutral-500")}>
            Sin grupo
          </p>
          <p className={cn("text-2xl font-bold mt-1", statsUngrouped > 0 ? "text-amber-700" : "text-neutral-900")}>
            {statsUngrouped}
          </p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 min-w-[130px]">
          <p className="text-xs text-neutral-500 font-medium uppercase tracking-wide">Sin titular</p>
          <p className="text-2xl font-bold text-neutral-900 mt-1">{statsNoTitular}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <input
          type="search"
          placeholder="Buscar grupo o invitado…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-3 pr-8 text-sm text-neutral-900 placeholder:text-neutral-400 shadow-sm focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-200"
        />
        {search && (
          <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {noResults && (
        <p className="text-sm text-neutral-500">
          {search
            ? `Sin resultados para "${search}".`
            : selectedEventName
              ? `Sin invitados con grupo en ${selectedEventName}.`
              : "No hay grupos creados."}
        </p>
      )}

      {/* Groups */}
      {filteredGroups.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-700 uppercase tracking-wide">
            Grupos ({filteredGroups.length})
          </h2>
          <div className="space-y-2">
            {filteredGroups.map((g) => (
              <GroupRow
                key={g.id}
                group={g}
                ungrouped={ungrouped}
                invitationTypes={invitationTypes}
                selectedEventId={selectedEventId}
                events={events}
              />
            ))}
          </div>
        </section>
      )}

      {/* Ungrouped */}
      {filteredUngrouped.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <UserX className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-amber-700 uppercase tracking-wide">
              Sin grupo ({filteredUngrouped.length})
            </h2>
          </div>
          <div className="space-y-2">
            {filteredUngrouped.map((g) => (
              <UngroupedRow
                key={g.id}
                guest={g}
                groups={groupOptions}
                selectedEventId={selectedEventId}
                events={events}
              />
            ))}
          </div>
        </section>
      )}

      {filteredUngrouped.length === 0 && !search && statsUngrouped === 0 && filteredGroups.length > 0 && (
        <p className="text-sm text-emerald-700 font-medium">
          Todos los invitados {selectedEventName ? `de ${selectedEventName} ` : ""}tienen grupo familiar asignado.
        </p>
      )}
    </div>
  );
}
