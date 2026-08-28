"use client";

import React, { useState, useTransition, useRef, useId, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Mail,
  MessageCircle,
  Pencil,
  Trash2,
  Loader2,
  KeyRound,
  UtensilsCrossed,
  Users,
  ChevronDown,
  Check,
  X,
  ArrowRightLeft,
  Copy,
  Eye,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  approveGuestAction,
  rejectGuestAction,
} from "@/modules/admin/actions/approve-guests";
import {
  sendInvitationEmailAction,
  sendWhatsAppInvitationAction,
  sendFamilyGroupInvitationAction,
} from "@/modules/admin/actions/send-invitations";
import {
  softDeleteGuestAction,
  patchGuestInlineAction,
  resetGuestPasswordInlineAction,
} from "@/modules/admin/actions/guests";
import {
  bulkInviteGuestsToEvent,
  bulkMoveGuestsBetweenEvents,
} from "@/modules/admin/actions/participation";
import { generateGuestPassword } from "@/lib/auth/guest-password";
import { familyGroupStatsKey } from "@/lib/family-groups/stats-key";
import { setFamilyPrimaryAction, assignGuestToFamilyGroupByNameAction } from "@/modules/admin/actions/family-groups";
import { RevertGuestInvitationButton } from "@/modules/admin/components/revert-guest-invitation-button";
import {
  BulkOperationProgress,
  type BulkOperationProgressState,
} from "@/modules/admin/components/bulk-operation-progress";
import {
  resolveGuestRsvpStatus,
  resolveGuestAttendeeCount,
  type GuestParticipationRsvpMap,
} from "@/lib/wedding-events/rsvp-dashboard";
import {
  getGuestEventMembership,
  type GuestParticipationMap,
  type WeddingEventRef,
} from "@/lib/wedding-events/guest-invited";
import type { InvitationStatus } from "@/types/database";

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
  participationRsvp: GuestParticipationRsvpMap,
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

function emailTrackingLabel(guest: GuestRow): string | null {
  if (guest.invitation_email_opened_at) return "Email leído";
  if (guest.invitation_email_delivered_at) return "Email entregado";
  if (guest.invitation_sent_at) return "Email enviado";
  return null;
}

interface Props {
  guests: GuestRow[];
  typeMap: Record<string, { name: string; slug: string }>;
  invitationTypes: { id: string; slug: string; name: string }[];
  tableAssignmentMap: Record<string, { tableNumber: number | null; tableName: string }>;
  assignedGuestIds: string[];
  existingGroups: string[];
  eventInvite?: {
    targetEventId: string;
    sourceEventId: string;
    targetEventName: string;
    sourceEventName: string;
    showAdd?: boolean;
    showMove?: boolean;
  };
  displayEventId?: string | null;
  primaryEventId?: string | null;
  participationRsvp?: GuestParticipationRsvpMap;
  mealSummaryByGuestId?: Record<string, string | null>;
  participationByGuest?: GuestParticipationMap;
  weddingEvents?: WeddingEventRef[];
  bulkAddAllCandidates?: boolean;
}

const APPROVAL_COLORS: Record<string, string> = {
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
  approved: "bg-green-50 text-green-700 border-green-200",
  rejected: "bg-red-50 text-red-600 border-red-200",
};

const APPROVAL_LABELS: Record<string, string> = {
  pending: "Revisión pend.",
  approved: "Acceso aprob.",
  rejected: "Rechazado",
};

const RSVP_LABELS: Record<string, string> = {
  pending: "Sin confirmar",
  confirmed: "Confirmó",
  declined: "No asiste",
};

const RSVP_COLORS: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-green-50 text-green-800 border-green-200",
  declined: "bg-red-50 text-red-700 border-red-200",
};

function isTypeB(typeId: string | null, typeMap: Record<string, { slug: string }>) {
  if (!typeId) return false;
  return typeMap[typeId]?.slug === "invitation_type_b";
}

function GuestEventBadges({
  guestId,
  weddingEvents,
  participationByGuest,
}: {
  guestId: string;
  weddingEvents: WeddingEventRef[];
  participationByGuest: GuestParticipationMap;
}) {
  if (weddingEvents.length === 0) return <span className="text-xs text-neutral-300">—</span>;

  const { labels } = getGuestEventMembership(
    guestId,
    weddingEvents,
    participationByGuest
  );

  if (labels.length === 0) {
    return <span className="text-xs text-neutral-400">Ninguno</span>;
  }

  return (
    <span className="flex flex-wrap gap-1">
      {labels.map((label) => (
        <span
          key={label}
          className="inline-flex rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium text-violet-700"
        >
          {label}
        </span>
      ))}
    </span>
  );
}

function presetPassword(name: string) {
  return generateGuestPassword(name);
}

// ─── Column Filter Dropdown ───────────────────────────────────────────────────

function ColumnFilterDropdown({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: Set<string>;
  onChange: (v: Set<string>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  const active = selected.size > 0;

  return (
    <div ref={ref} className="relative inline-flex items-center gap-0.5">
      <span>{label}</span>
      <button
        onClick={() => setOpen((v) => !v)}
        title="Filtrar"
        className={`p-0.5 rounded transition-colors ${
          active
            ? "text-blue-500 bg-blue-50 hover:bg-blue-100"
            : "text-neutral-400 hover:bg-neutral-200 hover:text-neutral-600"
        }`}
      >
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {active && (
        <span className="inline-flex items-center justify-center w-3.5 h-3.5 text-[9px] font-bold bg-blue-500 text-white rounded-full">
          {selected.size}
        </span>
      )}
      {open && (
        <div className="absolute top-full left-0 z-50 mt-1 min-w-[160px] bg-white border border-neutral-200 rounded-lg shadow-xl py-1 text-xs font-normal normal-case tracking-normal">
          {options.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-neutral-50 cursor-pointer text-neutral-700"
            >
              <input
                type="checkbox"
                checked={selected.has(opt.value)}
                onChange={(e) => {
                  const next = new Set(selected);
                  if (e.target.checked) next.add(opt.value);
                  else next.delete(opt.value);
                  onChange(next);
                }}
                className="rounded h-3 w-3"
              />
              {opt.label}
            </label>
          ))}
          {selected.size > 0 && (
            <button
              onClick={() => {
                onChange(new Set());
                setOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-red-50 border-t border-neutral-100 mt-1"
            >
              Limpiar filtro
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Inline Cells ─────────────────────────────────────────────────────────────

function InlineTextCell({
  value,
  placeholder,
  onSave,
  variant = "default",
}: {
  value: string | null;
  placeholder: string;
  onSave: (v: string) => Promise<void>;
  variant?: "default" | "name";
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isName = variant === "name";

  function startEdit() {
    setDraft(value ?? "");
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  async function commit() {
    if (draft === (value ?? "")) {
      setEditing(false);
      return;
    }
    setSaving(true);
    await onSave(draft);
    setSaving(false);
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        disabled={saving}
        placeholder={placeholder}
        className={
          isName
            ? "w-full min-w-[140px] px-2 py-1 text-sm font-medium border border-neutral-300 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400 bg-white disabled:opacity-50"
            : "w-full min-w-[110px] px-2 py-1 text-xs border border-neutral-300 rounded-md focus:outline-none focus:ring-1 focus:ring-neutral-400 bg-white disabled:opacity-50"
        }
      />
    );
  }

  return (
    <button
      onClick={startEdit}
      title="Clic para editar"
      className="group flex items-center gap-1 text-left w-full"
    >
      {value ? (
        <span
          className={
            isName
              ? "font-medium text-sm text-neutral-900 truncate max-w-[180px]"
              : "text-xs text-neutral-700 truncate max-w-[140px]"
          }
        >
          {value}
        </span>
      ) : (
        <span className={`italic ${isName ? "text-sm text-neutral-400" : "text-xs text-neutral-300"}`}>
          {placeholder}
        </span>
      )}
      <Pencil className="h-2.5 w-2.5 text-neutral-300 opacity-0 group-hover:opacity-100 shrink-0" />
    </button>
  );
}

function InlineTypeSelect({
  value,
  options,
  onChange,
}: {
  value: string | null;
  options: { id: string; slug: string; name: string }[];
  onChange: (id: string | null) => Promise<void>;
}) {
  // Optimistic local state — shows change instantly without waiting for RSC refetch
  const [localValue, setLocalValue] = useState(value);
  const [saving, setSaving] = useState(false);

  // Sync when server confirms new data via RSC prop update
  useEffect(() => { setLocalValue(value); }, [value]);

  async function handle(e: React.ChangeEvent<HTMLSelectElement>) {
    const val = e.target.value || null;
    setLocalValue(val);   // instant visual feedback — no waiting
    setSaving(true);
    try {
      await onChange(val);
    } catch {
      setLocalValue(value); // revert on error
    } finally {
      setSaving(false);
    }
  }

  const isB = localValue ? options.find((o) => o.id === localValue)?.slug === "invitation_type_b" : false;

  return (
    <div className="relative">
      <select
        value={localValue ?? ""}
        onChange={handle}
        disabled={saving}
        className={`text-xs pr-6 pl-2 py-1 rounded-full border font-medium appearance-none cursor-pointer focus:outline-none disabled:opacity-50 ${
          isB
            ? "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100"
            : localValue
            ? "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
            : "bg-neutral-50 text-neutral-400 border-neutral-200 hover:bg-neutral-100"
        }`}
      >
        <option value="">— sin tipo —</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      {saving && (
        <Loader2 className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-neutral-400" />
      )}
    </div>
  );
}

function InlineSideSelect({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (side: string | null) => Promise<void>;
}) {
  const [localValue, setLocalValue] = useState(value ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLocalValue(value ?? "");
  }, [value]);

  async function handle(e: React.ChangeEvent<HTMLSelectElement>) {
    const raw = e.target.value;
    const val = raw === "" ? null : raw;
    setLocalValue(raw);
    setSaving(true);
    try {
      await onChange(val);
    } catch {
      setLocalValue(value ?? "");
    } finally {
      setSaving(false);
    }
  }

  const cls =
    localValue === "novia"
      ? "bg-pink-50 text-pink-700 border-pink-200 hover:bg-pink-100"
      : localValue === "novio"
        ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
        : "bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100";

  return (
    <div className="relative">
      <select
        value={localValue}
        onChange={handle}
        disabled={saving}
        className={`text-xs pr-6 pl-2 py-1 rounded-full border font-medium appearance-none cursor-pointer focus:outline-none disabled:opacity-50 ${cls}`}
      >
        <option value="">Sin lado</option>
        <option value="novio">Novio</option>
        <option value="novia">Novia</option>
      </select>
      {saving && (
        <Loader2 className="absolute right-1.5 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-neutral-400" />
      )}
    </div>
  );
}

function InlineFamilyGroupCell({
  value,
  existingGroups,
  onSave,
  isPrimary = false,
  inLinkedGroup = false,
  onMakePrimary,
  actionsDisabled = false,
}: {
  value: string | null;
  existingGroups: string[];
  onSave: (v: string | null, makePrimary?: boolean) => Promise<void>;
  isPrimary?: boolean;
  /** Tiene `family_group_id` enlazado a `family_groups`. */
  inLinkedGroup?: boolean;
  onMakePrimary?: () => Promise<void>;
  actionsDisabled?: boolean;
}) {
  const [localValue, setLocalValue] = useState(value);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const [makePrimary, setMakePrimary] = useState(isPrimary);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    setMakePrimary(isPrimary);
  }, [isPrimary]);

  function startEdit() {
    setDraft(localValue ?? "");
    setMakePrimary(isPrimary);
    setEditing(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  async function commit() {
    const next = draft.trim() || null;
    if (next === (localValue || null) && makePrimary === isPrimary) {
      setEditing(false);
      return;
    }
    setLocalValue(next);
    setSaving(true);
    setEditing(false);
    try {
      await onSave(next, makePrimary);
    } catch {
      setLocalValue(value);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    setLocalValue(null);
    try {
      await onSave(null);
    } catch {
      setLocalValue(value);
    }
  }

  if (editing) {
    return (
      <div className="space-y-2">
        <datalist id={listId}>
          {existingGroups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          list={listId}
          disabled={saving}
          placeholder="Nombre del grupo"
          className="w-full min-w-[120px] px-2 py-1 text-xs border border-violet-300 rounded-md focus:outline-none focus:ring-1 focus:ring-violet-400 bg-white disabled:opacity-50"
        />
        <label className="flex items-center gap-2 text-xs text-neutral-600">
          <input
            type="checkbox"
            checked={makePrimary}
            onChange={(e) => setMakePrimary(e.target.checked)}
            disabled={saving || !draft.trim()}
            className="rounded"
          />
          Titular del grupo
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={commit}
            disabled={saving || !draft.trim()}
            className="px-2 py-1 text-xs rounded-md bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
          >
            Guardar
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            disabled={saving}
            className="px-2 py-1 text-xs rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  if (localValue) {
    return (
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium border rounded-full bg-violet-50 text-violet-700 border-violet-200 group">
          <button
            type="button"
            onClick={startEdit}
            title="Clic para editar grupo"
            disabled={actionsDisabled}
            className="inline-flex items-center gap-1 hover:text-violet-900 transition-colors disabled:opacity-50"
          >
            <Users className="h-2.5 w-2.5" />
            {localValue}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            title="Quitar del grupo"
            disabled={actionsDisabled || isPrimary}
            className="ml-0.5 rounded-full hover:bg-violet-200 text-violet-400 hover:text-violet-700 transition-colors leading-none disabled:opacity-40"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </span>
        {inLinkedGroup && isPrimary && (
          <Badge
            variant="outline"
            className="text-[10px] uppercase tracking-wide text-emerald-700 border-emerald-200 bg-emerald-50"
          >
            Titular
          </Badge>
        )}
        {!isPrimary && onMakePrimary && (
          <button
            type="button"
            title="Designar titular permanente"
            disabled={actionsDisabled}
            onClick={onMakePrimary}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 hover:text-amber-900 disabled:opacity-50"
          >
            <Star className="h-3 w-3" />
            Hacer titular
          </button>
        )}
        {!inLinkedGroup && (
          <button
            type="button"
            disabled={actionsDisabled || saving}
            onClick={() => onSave(localValue, makePrimary || isPrimary)}
            className="text-[10px] font-medium text-violet-700 hover:text-violet-900 disabled:opacity-50"
          >
            Enlazar grupo
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={startEdit}
      title="Clic para asignar grupo familiar"
      disabled={actionsDisabled}
      className="group flex items-center gap-1 text-left w-full disabled:opacity-50"
    >
      <span className="text-xs text-neutral-300 italic group-hover:text-neutral-400 transition-colors">
        + grupo
      </span>
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function GuestsTable({
  guests,
  typeMap,
  invitationTypes,
  tableAssignmentMap,
  assignedGuestIds,
  existingGroups,
  eventInvite,
  displayEventId = null,
  primaryEventId = null,
  participationRsvp = {},
  mealSummaryByGuestId = {},
  participationByGuest = {},
  weddingEvents = [],
  bulkAddAllCandidates = false,
}: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const [bulkProgress, setBulkProgress] = useState<BulkOperationProgressState | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [resetingId, setResetingId] = useState<string | null>(null);
  const [resetDrafts, setResetDrafts] = useState<Record<string, string>>({});

  // Excel-like column filters
  const [filters, setFilters] = useState<{
    lado: Set<string>;
    tipo: Set<string>;
    estado: Set<string>;
    mesa: Set<string>;
    grupo: Set<string>;
  }>({
    lado: new Set(),
    tipo: new Set(),
    estado: new Set(),
    mesa: new Set(),
    grupo: new Set(),
  });

  function setFilter(key: keyof typeof filters, val: Set<string>) {
    setFilters((prev) => ({ ...prev, [key]: val }));
  }

  const assignedSet = new Set(assignedGuestIds);

  const groupStats = React.useMemo(() => {
    const map = new Map<
      string,
      {
        members: number;
        confirmed: number;
        vegetarians: number;
        primaryGuestId: string | null;
        primaryName: string | null;
      }
    >();
    for (const g of guests) {
      const key = familyGroupStatsKey(g.family_group_id, g.family_group);
      if (!key) continue;
      const cur = map.get(key) ?? {
        members: 0,
        confirmed: 0,
        vegetarians: 0,
        primaryGuestId: null,
        primaryName: null,
      };
      cur.members += 1;
      if (g.invitation_status === "confirmed") cur.confirmed += 1;
      if (g.is_vegetarian === true) cur.vegetarians += 1;
      if (g.is_family_primary) {
        cur.primaryGuestId = g.id;
        cur.primaryName = g.name;
      }
      map.set(key, cur);
    }
    return map;
  }, [guests]);

  const selectedFamilyGroupId = React.useMemo(() => {
    const ids = [...selected]
      .map((id) => guests.find((g) => g.id === id)?.family_group_id)
      .filter((id): id is string => !!id);
    if (!ids.length) return null;
    const unique = new Set(ids);
    return unique.size === 1 ? ids[0]! : null;
  }, [selected, guests]);

  function countBy<T extends string>(values: T[], pick: (g: GuestRow) => T) {
    const counts = new Map<T, number>();
    for (const g of guests) {
      const key = pick(g);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }

  const ladoCounts = countBy(
    ["novio", "novia", "__none__"] as const,
    (g) => (g.side === "novio" || g.side === "novia" ? g.side : "__none__") as "novio" | "novia" | "__none__"
  );

  const ladoOptions = (["novio", "novia", "__none__"] as const).map((v) => ({
    value: v,
    label:
      v === "__none__"
        ? `— sin lado — (${ladoCounts.get(v) ?? 0})`
        : `${v.charAt(0).toUpperCase()}${v.slice(1)} (${ladoCounts.get(v) ?? 0})`,
  }));

  const tipoOptions = invitationTypes.map((t) => {
    const count = guests.filter((g) => g.invitation_type_id === t.id).length;
    return {
      value: t.id,
      label: `${typeMap[t.id]?.name ?? t.name} (${count})`,
    };
  });

  const withoutTypeCount = guests.filter((g) => !g.invitation_type_id).length;
  if (withoutTypeCount > 0) {
    tipoOptions.push({
      value: "__none__",
      label: `— sin tipo — (${withoutTypeCount})`,
    });
  }

  const estadoCounts = countBy(
    [...new Set(guests.map((g) => g.approval_status))] as string[],
    (g) => g.approval_status
  );

  const estadoOptions = [...new Set(guests.map((g) => g.approval_status))].map((v) => ({
    value: v,
    label: `${APPROVAL_LABELS[v] ?? v} (${estadoCounts.get(v) ?? 0})`,
  }));

  const mesaOptions = [
    {
      value: "assigned",
      label: `Con mesa (${guests.filter((g) => tableAssignmentMap[g.id]).length})`,
    },
    {
      value: "unassigned",
      label: `Sin mesa (${guests.filter((g) => !tableAssignmentMap[g.id]).length})`,
    },
  ];

  const grupoCounts = countBy(
    [...new Set(guests.map((g) => g.family_group ?? "__none__"))] as string[],
    (g) => g.family_group ?? "__none__"
  );

  const grupoOptions = [...new Set(guests.map((g) => g.family_group ?? "__none__"))].map((v) => ({
    value: v,
    label:
      v === "__none__"
        ? `— sin grupo — (${grupoCounts.get(v) ?? 0})`
        : `${v} (${grupoCounts.get(v) ?? 0})`,
  }));

  // Apply filters
  const filteredGuests = guests.filter((g) => {
    if (filters.lado.size > 0 && !filters.lado.has(g.side ?? "__none__")) return false;
    if (filters.tipo.size > 0 && !filters.tipo.has(g.invitation_type_id ?? "__none__")) return false;
    if (filters.estado.size > 0 && !filters.estado.has(g.approval_status)) return false;
    if (filters.mesa.size > 0) {
      const slot = tableAssignmentMap[g.id] ? "assigned" : "unassigned";
      if (!filters.mesa.has(slot)) return false;
    }
    if (filters.grupo.size > 0 && !filters.grupo.has(g.family_group ?? "__none__")) return false;
    return true;
  });

  const anyFilterActive =
    filters.lado.size > 0 ||
    filters.tipo.size > 0 ||
    filters.estado.size > 0 ||
    filters.mesa.size > 0 ||
    filters.grupo.size > 0;

  function toggleAll() {
    if (selected.size === filteredGuests.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filteredGuests.map((g) => g.id)));
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function doAction(fn: () => Promise<void>) {
    startTransition(() => fn());
  }

  async function handleApprove(guestId: string) {
    setLoadingId(guestId);
    const res = await approveGuestAction(guestId);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
    } else {
      toast.success(`Acceso aprobado para ${res.username}. Entra con el nombre completo.`);
      router.refresh();
    }
  }

  async function handleReject(guestId: string) {
    setLoadingId(guestId);
    const res = await rejectGuestAction(guestId);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else {
      toast.success("Invitado rechazado.");
      router.refresh();
    }
  }

  async function handleSendEmail(guestId: string) {
    setLoadingId(`email-${guestId}`);
    const res = await sendInvitationEmailAction(guestId);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Invitación enviada por email.");
    router.refresh();
  }

  async function handleSendWA(guestId: string) {
    setLoadingId(`wa-${guestId}`);
    const res = await sendWhatsAppInvitationAction(guestId);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success("Invitación enviada por WhatsApp.");
    router.refresh();
  }

  async function handleSendFamilyGroup() {
    if (!selectedFamilyGroupId) return;
    const stats = groupStats.get(selectedFamilyGroupId);
    if (!stats?.primaryGuestId) {
      toast.error("No hay titular designado en este grupo familiar.");
      return;
    }
    setLoadingId("family-group");
    const res = await sendFamilyGroupInvitationAction(selectedFamilyGroupId);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success(`Invitación enviada al titular (${stats.primaryName ?? "grupo familiar"}).`);
    router.refresh();
  }

  async function handleSetPrimaryAsync(guestId: string, familyGroupId: string) {
    setLoadingId(`primary-${guestId}`);
    const res = await setFamilyPrimaryAction(guestId, familyGroupId);
    setLoadingId(null);
    if (res && "error" in res) {
      toast.error(res.error);
      throw new Error(res.error);
    }
    toast.success("Titular actualizado.");
    router.refresh();
  }

  async function handleBulkApprove() {
    const ids = [...selected];
    setBulkProgress({
      kind: "approve",
      done: 0,
      total: ids.length,
      label: "Aprobando invitados…",
    });
    let approved = 0;
    let failed = 0;
    for (let i = 0; i < ids.length; i++) {
      const res = await approveGuestAction(ids[i]!);
      if ("success" in res) approved++;
      else failed++;
      setBulkProgress({
        kind: "approve",
        done: i + 1,
        total: ids.length,
        label: "Aprobando invitados…",
      });
    }
    setBulkProgress(null);
    toast.success(`${approved} aprobados, ${failed} fallidos.`);
    setSelected(new Set());
    router.refresh();
  }

  async function handleBulkReject() {
    const ids = [...selected];
    setBulkProgress({
      kind: "reject",
      done: 0,
      total: ids.length,
      label: "Rechazando invitados…",
    });
    let rejected = 0;
    let failed = 0;
    for (let i = 0; i < ids.length; i++) {
      const res = await rejectGuestAction(ids[i]!);
      if ("success" in res) rejected++;
      else failed++;
      setBulkProgress({
        kind: "reject",
        done: i + 1,
        total: ids.length,
        label: "Rechazando invitados…",
      });
    }
    setBulkProgress(null);
    toast.success(`${rejected} rechazados${failed ? `, ${failed} fallidos` : ""}.`);
    setSelected(new Set());
    router.refresh();
  }

  async function handleBulkEventInvite() {
    if (!eventInvite) return;
    const ids = [...selected];
    const res = await bulkInviteGuestsToEvent(
      ids,
      eventInvite.targetEventId,
      eventInvite.sourceEventId
    );
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${res.added ?? ids.length} copiado${(res.added ?? ids.length) !== 1 ? "s" : ""} a ${eventInvite.targetEventName} (permanecen en ${eventInvite.sourceEventName})`
    );
    setSelected(new Set());
    router.refresh();
  }

  async function handleBulkAddAllCandidates() {
    if (!eventInvite || guests.length === 0) return;
    const ids = guests.map((g) => g.id);
    const res = await bulkInviteGuestsToEvent(
      ids,
      eventInvite.targetEventId,
      eventInvite.sourceEventId
    );
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${res.added ?? ids.length} invitado${(res.added ?? ids.length) !== 1 ? "s" : ""} añadido${(res.added ?? ids.length) !== 1 ? "s" : ""} a ${eventInvite.targetEventName}`
    );
    router.refresh();
  }

  async function handleBulkEventMove() {
    if (!eventInvite) return;
    const ids = [...selected];
    const count = ids.length;
    const from = eventInvite.sourceEventName;
    const to = eventInvite.targetEventName;
    if (
      !confirm(
        `¿Mover ${count} invitado${count !== 1 ? "s" : ""} de ${from} a ${to}? Dejarán de estar en ${from}.`
      )
    ) {
      return;
    }
    const res = await bulkMoveGuestsBetweenEvents(
      ids,
      eventInvite.sourceEventId,
      eventInvite.targetEventId
    );
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      `${res.moved ?? count} movido${(res.moved ?? count) !== 1 ? "s" : ""} a ${to}`
    );
    setSelected(new Set());
    router.refresh();
  }

  async function handleDelete(guestId: string) {
    if (!confirm("¿Eliminar este invitado?")) return;
    setLoadingId(`del-${guestId}`);
    const res = await softDeleteGuestAction(guestId);
    setLoadingId(null);
    if ("error" in res) toast.error(res.error);
    else router.refresh();
  }

  async function patchField(
    guestId: string,
    field: "name" | "phone" | "email" | "invitation_type_id" | "side",
    value: string | null
  ) {
    const res = await patchGuestInlineAction(guestId, { [field]: value });
    if ("error" in res) toast.error(res.error);
    else router.refresh();
  }

  async function handleFamilyGroupSave(
    guestId: string,
    groupName: string | null,
    makePrimary?: boolean
  ) {
    const res = await assignGuestToFamilyGroupByNameAction(guestId, groupName, {
      makePrimary,
    });
    if ("error" in res) {
      toast.error(res.error);
      throw new Error(res.error);
    }
    router.refresh();
  }

  function openReset(guest: GuestRow) {
    setResetDrafts((p) => ({ ...p, [guest.id]: presetPassword(guest.name) }));
    setResetingId(guest.id);
  }

  async function handleResetPassword(guestId: string) {
    const pw = resetDrafts[guestId] ?? "";
    if (!pw) return;
    setLoadingId(`reset-${guestId}`);
    const res = await resetGuestPasswordInlineAction(guestId, pw);
    setLoadingId(null);
    if ("error" in res) {
      toast.error(res.error);
    } else {
      toast.success("Contraseña actualizada.");
      setResetingId(null);
    }
  }

  if (guests.length === 0) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-12 text-center">
        <p className="text-sm text-neutral-400">No hay invitados con estos filtros.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filter summary bar */}
      {anyFilterActive && (
        <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
          <span className="font-medium">Filtros activos —</span>
          <span>{filteredGuests.length} de {guests.length} invitados</span>
          <button
            onClick={() =>
              setFilters({
                lado: new Set(),
                tipo: new Set(),
                estado: new Set(),
                mesa: new Set(),
                grupo: new Set(),
              })
            }
            className="ml-auto flex items-center gap-1 px-2 py-0.5 bg-blue-100 hover:bg-blue-200 rounded-md transition-colors"
          >
            <X className="h-3 w-3" />
            Limpiar todos
          </button>
        </div>
      )}

      {bulkAddAllCandidates && eventInvite && guests.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => doAction(handleBulkAddAllCandidates)}
            disabled={isPending}
            className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700 disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" />
            Añadir los {guests.length} a {eventInvite.targetEventName}
          </button>
        </div>
      )}

      {(selected.size > 0 || bulkProgress) && (
        <div className="space-y-3 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white">
          <div className="flex items-center gap-3">
            <span className="font-medium">
              {bulkProgress
                ? `Procesando ${bulkProgress.total} invitados`
                : `${selected.size} seleccionados`}
            </span>
            <div className="flex flex-1 flex-wrap gap-2">
              {eventInvite ? (
                <>
                  {(eventInvite.showAdd ?? true) && (
                    <button
                      onClick={() => doAction(handleBulkEventInvite)}
                      disabled={isPending || Boolean(bulkProgress)}
                      className="flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1 text-xs text-white hover:bg-violet-700 disabled:opacity-50"
                    >
                      <Copy className="h-3 w-3" />
                      Copiar a {eventInvite.targetEventName}
                    </button>
                  )}
                  {(eventInvite.showMove ?? true) && (
                    <button
                      onClick={() => doAction(handleBulkEventMove)}
                      disabled={isPending || Boolean(bulkProgress)}
                      className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <ArrowRightLeft className="h-3 w-3" />
                      Mover a {eventInvite.targetEventName}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={() => doAction(handleBulkApprove)}
                    disabled={isPending || Boolean(bulkProgress)}
                    className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1 text-xs text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Aprobar todos
                  </button>
                  <button
                    onClick={() => doAction(handleBulkReject)}
                    disabled={isPending || Boolean(bulkProgress)}
                    className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <XCircle className="h-3 w-3" />
                    Rechazar todos
                  </button>
                  {selectedFamilyGroupId && (
                    <button
                      onClick={() => doAction(handleSendFamilyGroup)}
                      disabled={isPending || Boolean(bulkProgress)}
                      className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Mail className="h-3 w-3" />
                      Enviar invitación al grupo
                    </button>
                  )}
                </>
              )}
            </div>
            <button
              onClick={() => {
                if (!bulkProgress) setSelected(new Set());
              }}
              disabled={Boolean(bulkProgress)}
              className="text-xs text-neutral-400 hover:text-white disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
          {bulkProgress ? (
            <BulkOperationProgress
              progress={bulkProgress}
              barClass={bulkProgress.kind === "reject" ? "bg-red-500" : "bg-green-500"}
            />
          ) : null}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 border-b border-neutral-200">
            <tr>
              <th className="px-3 py-3 w-8">
                <input
                  type="checkbox"
                  checked={selected.size === filteredGuests.length && filteredGuests.length > 0}
                  onChange={toggleAll}
                  className="rounded"
                />
              </th>

              {/* Nombre – no filter (text search handled at page level) */}
              <th
                className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap"
                title="Clic en la celda para editar el nombre"
              >
                Nombre
              </th>

              {/* Teléfono */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Teléfono
              </th>

              {/* Email */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Email
              </th>

              {/* Lado — filterable */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                <ColumnFilterDropdown
                  label="Lado"
                  options={ladoOptions}
                  selected={filters.lado}
                  onChange={(v) => setFilter("lado", v)}
                />
              </th>

              {/* Tipo — filterable */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                <ColumnFilterDropdown
                  label="Tipo"
                  options={tipoOptions}
                  selected={filters.tipo}
                  onChange={(v) => setFilter("tipo", v)}
                />
              </th>

              {weddingEvents.length > 1 && (
                <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                  Eventos
                </th>
              )}

              {/* Grupo familiar — filterable */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                <ColumnFilterDropdown
                  label="Grupo familiar"
                  options={grupoOptions}
                  selected={filters.grupo}
                  onChange={(v) => setFilter("grupo", v)}
                />
              </th>

              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Miembros
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Asisten
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Vegetarianos
              </th>

              {/* Mesa — filterable */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                <ColumnFilterDropdown
                  label="Mesa"
                  options={mesaOptions}
                  selected={filters.mesa}
                  onChange={(v) => setFilter("mesa", v)}
                />
              </th>

              {/* Revisión interna — filterable (acceso al sitio; no es RSVP) */}
              <th
                className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap"
                title="Aprobación de acceso: habilita usuario y contraseña. No confirma asistencia a la boda."
              >
                <ColumnFilterDropdown
                  label="Revisión"
                  options={estadoOptions}
                  selected={filters.estado}
                  onChange={(v) => setFilter("estado", v)}
                />
              </th>

              {/* RSVP — confirmación de asistencia */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                RSVP
              </th>

              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Asistentes
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Menú
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Mensaje
              </th>

              {/* Usuario */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Usuario
              </th>

              {/* Acciones */}
              <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide whitespace-nowrap">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {filteredGuests.map((guest) => {
              const isLoading = loadingId === guest.id;
              const typeB = isTypeB(guest.invitation_type_id, typeMap);
              const assignment = tableAssignmentMap[guest.id];
              const isReseting = resetingId === guest.id;
              const displayRsvp = resolveDisplayRsvp(
                guest,
                displayEventId,
                participationRsvp,
                primaryEventId
              );
              const maxAttendees = guest.max_attendees ?? 1;
              const attendees =
                displayEventId != null
                  ? resolveGuestAttendeeCount(
                      guest,
                      displayEventId,
                      participationRsvp,
                      primaryEventId
                    )
                  : displayRsvp === "confirmed"
                    ? guest.number_of_attendees ?? 0
                    : 0;
              const mealSummary =
                displayRsvp === "confirmed"
                  ? mealSummaryByGuestId[guest.id] ?? null
                  : null;

              return (
                <React.Fragment key={guest.id}>
                  <tr
                    className={`transition-colors ${
                      typeB
                        ? "bg-purple-50 hover:bg-purple-100"
                        : selected.has(guest.id)
                        ? "bg-neutral-50 hover:bg-neutral-100"
                        : "hover:bg-neutral-50"
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(guest.id)}
                        onChange={() => toggle(guest.id)}
                        className="rounded"
                      />
                    </td>

                    {/* Nombre */}
                    <td className="px-4 py-3 min-w-[160px]">
                      <InlineTextCell
                        variant="name"
                        value={guest.name}
                        placeholder="Nombre completo"
                        onSave={async (v) => patchField(guest.id, "name", v.trim())}
                      />
                      {guest.is_family_primary && (
                        <Badge
                          variant="outline"
                          className="mt-1 text-[10px] uppercase tracking-wide text-emerald-700 border-emerald-200 bg-emerald-50"
                        >
                          Titular
                        </Badge>
                      )}
                      {typeB && (
                        <span className="mt-0.5 block text-[10px] text-purple-500 font-semibold uppercase tracking-wide">
                          Tipo B
                        </span>
                      )}
                    </td>

                    {/* Teléfono */}
                    <td className="px-4 py-3 min-w-[130px]">
                      <InlineTextCell
                        value={guest.phone}
                        placeholder="+ teléfono"
                        onSave={(v) => patchField(guest.id, "phone", v || null)}
                      />
                    </td>

                    {/* Email */}
                    <td className="px-4 py-3 min-w-[150px]">
                      <InlineTextCell
                        value={guest.email}
                        placeholder="correo"
                        onSave={(v) => patchField(guest.id, "email", v || null)}
                      />
                    </td>

                    {/* Lado */}
                    <td className="px-4 py-3">
                      <InlineSideSelect
                        value={guest.side}
                        onChange={(side) => patchField(guest.id, "side", side)}
                      />
                    </td>

                    {/* Tipo */}
                    <td className="px-4 py-3">
                      <InlineTypeSelect
                        value={guest.invitation_type_id}
                        options={invitationTypes}
                        onChange={(id) => patchField(guest.id, "invitation_type_id", id)}
                      />
                    </td>

                    {weddingEvents.length > 1 && (
                      <td className="px-4 py-3 min-w-[100px]">
                        <GuestEventBadges
                          guestId={guest.id}
                          weddingEvents={weddingEvents}
                          participationByGuest={participationByGuest}
                        />
                      </td>
                    )}

                    {/* Grupo familiar */}
                    <td className="px-4 py-3 min-w-[180px]">
                      <div className="space-y-1.5">
                        <InlineFamilyGroupCell
                          value={guest.family_group}
                          existingGroups={existingGroups}
                          isPrimary={guest.is_family_primary}
                          inLinkedGroup={Boolean(guest.family_group_id)}
                          actionsDisabled={isPending || loadingId === `primary-${guest.id}`}
                          onSave={(v, makePrimary) =>
                            handleFamilyGroupSave(guest.id, v, makePrimary)
                          }
                          onMakePrimary={
                            guest.family_group_id
                              ? () => handleSetPrimaryAsync(guest.id, guest.family_group_id!)
                              : guest.family_group
                                ? () =>
                                    handleFamilyGroupSave(guest.id, guest.family_group, true)
                                : undefined
                          }
                        />
                        {(() => {
                          const statsKey = familyGroupStatsKey(
                            guest.family_group_id,
                            guest.family_group
                          );
                          if (!statsKey) return null;
                          const stats = groupStats.get(statsKey);
                          return stats?.primaryName && !guest.is_family_primary ? (
                            <p className="text-[10px] text-neutral-500">
                              Titular: {stats.primaryName}
                            </p>
                          ) : stats && !stats.primaryName ? (
                            <p className="text-[10px] text-amber-600">Sin titular — designa uno</p>
                          ) : null;
                        })()}
                      </div>
                    </td>

                    {/* Grupo stats */}
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      {(() => {
                        const statsKey = familyGroupStatsKey(
                          guest.family_group_id,
                          guest.family_group
                        );
                        return statsKey
                          ? (groupStats.get(statsKey)?.members ?? "—")
                          : "—";
                      })()}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      {(() => {
                        const statsKey = familyGroupStatsKey(
                          guest.family_group_id,
                          guest.family_group
                        );
                        const s = statsKey ? groupStats.get(statsKey) : undefined;
                        return s ? `${s.confirmed}/${s.members}` : "—";
                      })()}
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-600">
                      {(() => {
                        const statsKey = familyGroupStatsKey(
                          guest.family_group_id,
                          guest.family_group
                        );
                        return statsKey
                          ? (groupStats.get(statsKey)?.vegetarians ?? 0) || "—"
                          : "—";
                      })()}
                    </td>

                    {/* Mesa */}
                    <td className="px-4 py-3">
                      {assignment ? (
                        <Link
                          href="/admin/seating"
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium border rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 transition-colors"
                        >
                          <UtensilsCrossed className="h-3 w-3" />
                          {assignment.tableNumber != null
                            ? `Mesa ${assignment.tableNumber}`
                            : assignment.tableName || "Mesa"}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs border rounded-full bg-neutral-50 text-neutral-400 border-neutral-200">
                          Sin mesa
                        </span>
                      )}
                    </td>

                    {/* Revisión interna */}
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-full ${
                          APPROVAL_COLORS[guest.approval_status] ?? ""
                        }`}
                      >
                        {APPROVAL_LABELS[guest.approval_status] ?? guest.approval_status}
                      </span>
                    </td>

                    {/* RSVP */}
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-full ${
                          RSVP_COLORS[displayRsvp] ?? ""
                        }`}
                      >
                        {RSVP_LABELS[displayRsvp] ?? displayRsvp}
                      </span>
                    </td>

                    {/* Asistentes (RSVP individual) */}
                    <td className="px-4 py-3 text-sm text-neutral-600 whitespace-nowrap">
                      {displayRsvp === "confirmed" ? (
                        <span>
                          {attendees}/{maxAttendees}
                        </span>
                      ) : (
                        <span className="text-neutral-300">—</span>
                      )}
                    </td>

                    {/* Menú */}
                    <td className="px-4 py-3 max-w-[10rem]">
                      {mealSummary ? (
                        <p
                          className="text-xs text-neutral-600 truncate"
                          title={mealSummary}
                        >
                          {mealSummary}
                        </p>
                      ) : (
                        <span className="text-neutral-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Mensaje */}
                    <td className="px-4 py-3 max-w-[12rem]">
                      {guest.confirmation_notes?.trim() ? (
                        <p
                          className="text-xs text-neutral-600 line-clamp-2"
                          title={guest.confirmation_notes}
                        >
                          {guest.confirmation_notes}
                        </p>
                      ) : (
                        <span className="text-neutral-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Usuario */}
                    <td className="px-4 py-3">
                      {guest.username ? (
                        <code className="text-xs text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded">
                          {guest.username}
                        </code>
                      ) : (
                        <span className="text-neutral-300 text-xs">—</span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {guest.approval_status === "pending" && (
                          <>
                            <button
                              onClick={() => handleApprove(guest.id)}
                              disabled={isLoading || isPending}
                              title="Aprobar acceso (usuario/contraseña). No confirma asistencia."
                              className="p-1.5 rounded-md hover:bg-green-50 text-green-600 disabled:opacity-40"
                            >
                              {isLoading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              onClick={() => handleReject(guest.id)}
                              disabled={isLoading || isPending}
                              title="Rechazar"
                              className="p-1.5 rounded-md hover:bg-red-50 text-red-500 disabled:opacity-40"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        {guest.approval_status === "approved" && (
                          <>
                            <button
                              onClick={() => handleSendEmail(guest.id)}
                              disabled={loadingId === `email-${guest.id}` || !guest.email}
                              title={emailTrackingLabel(guest) ?? "Enviar email"}
                              className="p-1.5 rounded-md hover:bg-blue-50 text-blue-500 disabled:opacity-30 relative"
                            >
                              {loadingId === `email-${guest.id}` ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Mail className="h-4 w-4" />
                              )}
                              {guest.invitation_email_opened_at && (
                                <Eye className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 text-emerald-600" />
                              )}
                            </button>
                            <button
                              onClick={() => handleSendWA(guest.id)}
                              disabled={loadingId === `wa-${guest.id}` || !guest.phone}
                              title="Enviar WhatsApp"
                              className="p-1.5 rounded-md hover:bg-green-50 text-green-600 disabled:opacity-30"
                            >
                              {loadingId === `wa-${guest.id}` ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <MessageCircle className="h-4 w-4" />
                              )}
                            </button>
                          </>
                        )}
                        <RevertGuestInvitationButton
                          guestId={guest.id}
                          guestName={guest.name}
                          approvalStatus={guest.approval_status}
                          invitationStatus={displayRsvp}
                        />
                        {/* Password reset */}
                        <button
                          onClick={() =>
                            isReseting ? setResetingId(null) : openReset(guest)
                          }
                          title="Cambiar contraseña"
                          className={`p-1.5 rounded-md transition-colors ${
                            isReseting
                              ? "bg-amber-100 text-amber-600"
                              : "hover:bg-amber-50 text-amber-500"
                          }`}
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <Link
                          href={`/admin/guests/${guest.id}`}
                          title="Editar"
                          className="p-1.5 rounded-md hover:bg-neutral-100 text-neutral-500"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => handleDelete(guest.id)}
                          disabled={loadingId === `del-${guest.id}`}
                          title="Eliminar"
                          className="p-1.5 rounded-md hover:bg-red-50 text-red-400 disabled:opacity-40"
                        >
                          {loadingId === `del-${guest.id}` ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Inline password reset row */}
                  {isReseting && (
                    <tr className="border-b border-orange-100 bg-orange-50">
                      <td />
                      <td colSpan={10} className="px-4 py-2">
                        <div className="flex items-center gap-3 text-xs">
                          <KeyRound className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                          <span className="text-orange-700 font-medium">Nueva contraseña para {guest.username}:</span>
                          <input
                            value={resetDrafts[guest.id] ?? ""}
                            onChange={(e) =>
                              setResetDrafts((p) => ({ ...p, [guest.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleResetPassword(guest.id);
                              if (e.key === "Escape") setResetingId(null);
                            }}
                            className="px-2 py-1 border border-orange-300 rounded-md font-mono text-xs focus:outline-none focus:ring-1 focus:ring-orange-400 bg-white min-w-[140px]"
                            autoFocus
                          />
                          <button
                            onClick={() => handleResetPassword(guest.id)}
                            disabled={loadingId === `reset-${guest.id}`}
                            className="flex items-center gap-1 px-2 py-1 bg-orange-500 text-white rounded-md hover:bg-orange-600 disabled:opacity-50 transition-colors"
                          >
                            {loadingId === `reset-${guest.id}` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            Guardar
                          </button>
                          <button
                            onClick={() => setResetingId(null)}
                            className="flex items-center gap-1 px-2 py-1 text-neutral-500 hover:text-neutral-700 transition-colors"
                          >
                            <X className="h-3 w-3" />
                            Cancelar
                          </button>
                          <span className="text-orange-400 ml-auto text-[11px]">
                            Preset: nombre + 2026
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
