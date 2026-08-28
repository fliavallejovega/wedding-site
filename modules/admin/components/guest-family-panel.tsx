"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserPlus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addMemberToGroupAction,
  setFamilyPrimaryAction,
  removeMemberFromGroupAction,
  createFamilyGroupAction,
  assignGuestToFamilyGroupAction,
  assignGuestToFamilyGroupByNameAction,
} from "@/modules/admin/actions/family-groups";
import type { Guest, InvitationType } from "@/types";

type FamilyMember = {
  id: string;
  name: string;
  is_family_primary: boolean;
  invitation_status: string;
  is_vegetarian: boolean | null;
};

interface GuestFamilyPanelProps {
  guest: Guest;
  members: FamilyMember[];
  familyGroups: { id: string; name: string }[];
  invitationTypes: InvitationType[];
}

export function GuestFamilyPanel({
  guest,
  members,
  familyGroups,
  invitationTypes,
}: GuestFamilyPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newMemberName, setNewMemberName] = useState("");
  const [newGroupName, setNewGroupName] = useState("");

  const groupId = guest.family_group_id;
  const legacyGroupName = guest.family_group?.trim() || null;
  const hasUnlinkedGroup = !groupId && Boolean(legacyGroupName);

  function run(action: () => Promise<{ error?: string; success?: true }>) {
    startTransition(async () => {
      const res = await action();
      if (res && "error" in res && res.error) toast.error(res.error);
      else {
        toast.success("Grupo actualizado.");
        router.refresh();
      }
    });
  }

  return (
    <div className="rounded-md border border-neutral-200 bg-neutral-50 px-4 py-4 space-y-4">
      <div>
        <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
          Grupo familiar
        </p>
        <p className="text-sm text-neutral-600 mt-1">
          El titular recibe la invitación y confirma por cada persona del grupo.
        </p>
      </div>

      {!groupId ? (
        <div className="space-y-4">
          {hasUnlinkedGroup && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-3 space-y-3">
              <p className="text-sm text-amber-900">
                Grupo <span className="font-medium">{legacyGroupName}</span> sin enlazar a la
                base de datos. Los miembros pueden no coincidir con la tabla hasta enlazarlo.
              </p>
              {members.length > 0 && (
                <ul className="space-y-1 text-sm text-amber-900/90">
                  {members.map((m) => (
                    <li key={m.id}>
                      {m.name}
                      {m.is_family_primary ? " · titular" : ""}
                    </li>
                  ))}
                </ul>
              )}
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  run(() =>
                    assignGuestToFamilyGroupByNameAction(guest.id, legacyGroupName, {
                      makePrimary: guest.is_family_primary ? true : undefined,
                    })
                  )
                }
              >
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enlazar grupo
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2 items-end">
            <div className="space-y-1 flex-1 min-w-[160px]">
              <Label htmlFor="new_group_name">Crear grupo</Label>
              <Input
                id="new_group_name"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Familia Pérez"
                disabled={isPending}
              />
            </div>
            <Button
              type="button"
              disabled={isPending || !newGroupName.trim()}
              onClick={() =>
                run(async () => {
                  const created = await createFamilyGroupAction(newGroupName);
                  if ("error" in created) return created;
                  if (!created.id) return { error: "No se pudo crear el grupo." };
                  const assigned = await assignGuestToFamilyGroupAction(guest.id, created.id, {
                    isPrimary: true,
                  });
                  return assigned;
                })
              }
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear y asignar
            </Button>
          </div>

          {familyGroups.length > 0 && (
            <div className="flex flex-wrap gap-2 items-end">
              <div className="space-y-1 flex-1 min-w-[160px]">
                <Label htmlFor="existing_group">Unir a grupo existente</Label>
                <select
                  id="existing_group"
                  defaultValue=""
                  disabled={isPending}
                  className="w-full border border-neutral-200 rounded-md px-3 py-2 text-sm bg-white"
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) return;
                    run(async () => {
                      const res = await assignGuestToFamilyGroupAction(guest.id, id, {
                        isPrimary: true,
                      });
                      e.target.value = "";
                      return res;
                    });
                  }}
                >
                  <option value="">Seleccionar grupo…</option>
                  {familyGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-sm font-medium text-neutral-800">
              {guest.family_group ?? "Grupo"}
            </span>
            {guest.is_family_primary && (
              <span className="text-[10px] uppercase tracking-wide text-emerald-600 font-semibold">
                Titular
              </span>
            )}
          </div>

          <ul className="space-y-2">
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
              >
                <div>
                  <span className="font-medium text-neutral-800">{m.name}</span>
                  {m.is_family_primary && (
                    <span className="ml-2 text-[10px] text-emerald-600 uppercase">Titular</span>
                  )}
                  <p className="text-xs text-neutral-500 mt-0.5">
                    RSVP: {m.invitation_status}
                    {m.invitation_status === "confirmed" &&
                      ` · ${m.is_vegetarian ? "vegetariano" : "no vegetariano"}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  {!m.is_family_primary && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() =>
                          run(() => setFamilyPrimaryAction(m.id, groupId))
                        }
                        title="Designar titular"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => run(() => removeMemberFromGroupAction(m.id))}
                      >
                        Quitar
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2 items-end">
            <div className="space-y-1 flex-1 min-w-[160px]">
              <Label htmlFor="member_name">Añadir miembro</Label>
              <Input
                id="member_name"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="Nombre"
                disabled={isPending}
              />
            </div>
            <Button
              type="button"
              disabled={isPending || !newMemberName.trim() || !invitationTypes[0]}
              onClick={() => {
                const fd = new FormData();
                fd.set("name", newMemberName);
                fd.set("invitation_type_id", guest.invitation_type_id ?? invitationTypes[0]!.id);
                run(async () => {
                  const res = await addMemberToGroupAction(groupId, fd);
                  if ("success" in res) setNewMemberName("");
                  return res;
                });
              }}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span className="ml-2">Añadir</span>
            </Button>
          </div>

          {familyGroups.length > 1 && (
            <div className="text-xs text-neutral-500">
              Otros grupos:{" "}
              {familyGroups
                .filter((g) => g.id !== groupId)
                .map((g) => g.name)
                .join(", ")}
            </div>
          )}
        </>
      )}
    </div>
  );
}
