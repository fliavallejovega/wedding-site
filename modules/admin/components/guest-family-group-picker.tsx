"use client";

import { Users } from "lucide-react";
import { Label } from "@/components/ui/label";
import type { FamilyGroupPickerOption } from "@/modules/admin/queries/family-groups";

const RSVP_LABELS: Record<string, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinado",
};

export function GuestFamilyGroupPicker({
  groups,
  value,
  onChange,
  disabled,
}: {
  groups: FamilyGroupPickerOption[];
  value: string;
  onChange: (groupId: string) => void;
  disabled?: boolean;
}) {
  const selected = groups.find((g) => g.id === value) ?? null;

  return (
    <div className="space-y-3 rounded-lg border border-neutral-200 bg-neutral-50/50 p-4">
      <div>
        <p className="text-sm font-medium text-neutral-900">Grupo familiar (opcional)</p>
        <p className="mt-0.5 text-xs text-neutral-500">
          Une al invitado nuevo a un grupo existente. No será titular; el titular actual sigue
          recibiendo la invitación del grupo.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="family_group_id">Grupo</Label>
        <select
          id="family_group_id"
          name="family_group_id"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || groups.length === 0}
          className="w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">Sin grupo — invitado individual</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.members.length} integrante{g.members.length !== 1 ? "s" : ""})
            </option>
          ))}
        </select>
        {groups.length === 0 ? (
          <p className="text-xs text-neutral-400">
            No hay grupos familiares. Créalos desde la ficha de un invitado o en Invitados →
            Grupos.
          </p>
        ) : null}
      </div>

      {selected ? (
        <div className="rounded-md border border-neutral-200 bg-white p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-neutral-500">
            <Users className="h-3.5 w-3.5" aria-hidden />
            Integrantes de {selected.name}
          </div>
          {selected.members.length === 0 ? (
            <p className="text-sm text-neutral-500">Este grupo aún no tiene miembros enlazados.</p>
          ) : (
            <ul className="space-y-2">
              {selected.members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-start justify-between gap-2 rounded-md border border-neutral-100 bg-neutral-50 px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-neutral-800">{m.name}</span>
                    {m.is_family_primary ? (
                      <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                        Titular
                      </span>
                    ) : null}
                    <p className="mt-0.5 text-xs text-neutral-500">
                      RSVP: {RSVP_LABELS[m.invitation_status] ?? m.invitation_status}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-neutral-500">
            El invitado que estás creando se añadirá a esta lista al guardar.
          </p>
        </div>
      ) : null}
    </div>
  );
}
