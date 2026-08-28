"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  createGuestAction,
  updateGuestAction,
} from "@/modules/admin/actions/guests";
import type { Guest, InvitationType } from "@/types";
import type { WeddingEvent } from "@/lib/wedding-events/types";
import {
  GuestParticipationFields,
  type ParticipationFormState,
} from "@/modules/admin/components/guest-participation-fields";
import { GuestFamilyGroupPicker } from "@/modules/admin/components/guest-family-group-picker";
import type { FamilyGroupPickerOption } from "@/modules/admin/queries/family-groups";

interface GuestFormProps {
  mode: "create" | "edit";
  guest?: Guest & { invitation_type_slug?: string };
  invitationTypes: InvitationType[];
  weddingEvents?: WeddingEvent[];
  participationInitial?: ParticipationFormState;
  multiEventEnabled?: boolean;
  familyGroups?: FamilyGroupPickerOption[];
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined",
};

export function GuestForm({
  mode,
  guest,
  invitationTypes,
  weddingEvents = [],
  participationInitial,
  multiEventEnabled = false,
  familyGroups = [],
}: GuestFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(guest?.active ?? true);
  const [familyGroupId, setFamilyGroupId] = useState("");
  const [invitationTypeId, setInvitationTypeId] = useState(
    guest?.invitation_type_id ?? invitationTypes[0]?.id ?? ""
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    formData.set("active", active ? "true" : "false");

    startTransition(async () => {
      const result =
        mode === "create"
          ? await createGuestAction(formData)
          : await updateGuestAction(guest!.id, formData);

      if ("error" in result) {
        setError(result.error);
        toast.error(result.error);
      } else {
        toast.success(
          mode === "create" ? "Guest created." : "Guest updated."
        );
        router.push("/admin/guests");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-lg">
      {/* Full name */}
      <div className="space-y-1.5">
        <Label htmlFor="name">Full name</Label>
        <Input
          id="name"
          name="name"
          defaultValue={guest?.name ?? ""}
          placeholder="Ana García"
          required
          disabled={isPending}
        />
      </div>

      {/* Username — optional on create; credentials are generated when you approve the guest */}
      <div className="space-y-1.5">
        <Label htmlFor="username">Usuario (opcional)</Label>
        <Input
          id="username"
          name="username"
          defaultValue={guest?.username ?? ""}
          placeholder="ana.garcia"
          readOnly={mode === "edit"}
          disabled={isPending}
          className={mode === "edit" ? "bg-neutral-50 cursor-not-allowed opacity-70" : ""}
        />
        {mode === "create" && (
          <p className="text-xs text-neutral-400">
            Si lo dejas vacío, el invitado queda pendiente sin acceso; al aprobarlo en la lista se crean usuario y contraseña.
            Si lo rellenas, usa minúsculas, números, _ . - y una contraseña temporal (mín. 8 caracteres). No se puede cambiar después.
          </p>
        )}
      </div>

      {/* Password */}
      <div className="space-y-1.5">
        <Label htmlFor="password">
          {mode === "create" ? "Contraseña temporal (solo si hay usuario)" : "New password (optional)"}
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder={
            mode === "create"
              ? "Obligatoria solo si indicaste usuario"
              : "Leave blank to keep current"
          }
          disabled={isPending}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gender">Sexo</Label>
        <select
          id="gender"
          name="gender"
          defaultValue={guest?.gender ?? "unspecified"}
          disabled={isPending}
          className="w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm"
        >
          <option value="unspecified">Sin especificar</option>
          <option value="male">Hombre</option>
          <option value="female">Mujer</option>
          <option value="child">Niño/a</option>
        </select>
        <p className="text-xs text-neutral-500">
          Es la referencia para sexo en la ficha y para el icono genérico en el plano (hombre / mujer / niño) cuando no hay foto.
          Los iconos de <span className="font-medium">novio / novia</span> en el canvas son un ajuste aparte en el plano de mesas (no sustituyen al &quot;lado&quot; del import); se limpian si vuelves aquí a &quot;Sin especificar&quot;.
        </p>
      </div>

      {/* Seating / visual profile — edit only */}
      {mode === "edit" && guest && (
        <div className="space-y-3 rounded-md border border-neutral-200 bg-white px-4 py-3">
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">Plano de mesas</p>
          <p className="text-xs text-neutral-500 -mt-1">
            El sexo se configura arriba. Aquí solo lo que se ve en el canvas (imagen y notas).
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="avatar_url">Avatar (URL de imagen)</Label>
            <Input
              id="avatar_url"
              name="avatar_url"
              type="url"
              placeholder="https://…"
              defaultValue={guest.avatar_url ?? ""}
              disabled={isPending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="avatar_style">Estilo de icono (opcional)</Label>
            <Input
              id="avatar_style"
              name="avatar_style"
              placeholder="p.ej. monograma"
              defaultValue={guest.avatar_style ?? ""}
              disabled={isPending}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dietary_notes">Restricciones alimenticias</Label>
            <textarea
              id="dietary_notes"
              name="dietary_notes"
              rows={2}
              defaultValue={guest.dietary_notes ?? ""}
              disabled={isPending}
              className="w-full rounded-md border border-neutral-200 px-3 py-2 text-sm"
            />
          </div>
        </div>
      )}

      {mode === "create" ? (
        <GuestFamilyGroupPicker
          groups={familyGroups}
          value={familyGroupId}
          onChange={setFamilyGroupId}
          disabled={isPending}
        />
      ) : null}

      {/* Invitation type */}
      <div className="space-y-1.5">
        <Label htmlFor="invitation_type_id">Tipo de invitación</Label>
        <p className="text-xs text-neutral-500 mb-1.5">
          Tipo B = fiesta privada (solo boda religiosa).
        </p>
        <Select
          name="invitation_type_id"
          value={invitationTypeId}
          onValueChange={(value) => setInvitationTypeId(value ?? "")}
          required
          disabled={isPending}
        >
          <SelectTrigger id="invitation_type_id">
            <SelectValue placeholder="Select type…" />
          </SelectTrigger>
          <SelectContent>
            {invitationTypes.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Max attendees */}
      <div className="space-y-1.5">
        <Label htmlFor="max_attendees">Max attendees allowed</Label>
        <Input
          id="max_attendees"
          name="max_attendees"
          type="number"
          min={1}
          max={20}
          defaultValue={guest?.max_attendees ?? 1}
          required
          disabled={isPending}
        />
      </div>

      {multiEventEnabled && weddingEvents.length > 0 && (
        <GuestParticipationFields
          key={guest?.id ?? "new"}
          events={weddingEvents}
          initial={participationInitial}
          defaultMaxAttendees={guest?.max_attendees ?? 1}
        />
      )}

      {/* Active toggle — edit mode only */}
      {mode === "edit" && (
        <div className="flex items-center gap-3">
          <Switch
            id="active"
            checked={active}
            onCheckedChange={setActive}
            disabled={isPending}
          />
          <Label htmlFor="active" className="cursor-pointer">
            Active
          </Label>
        </div>
      )}

      {/* RSVP state — edit mode only */}
      {mode === "edit" && guest && (
        <div className="rounded-md border border-neutral-200 bg-neutral-50 px-4 py-3 space-y-1">
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            RSVP Status
          </p>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-medium text-neutral-700">
              {STATUS_LABELS[guest.invitation_status] ?? guest.invitation_status}
            </span>
            <span className="text-neutral-400">
              {guest.number_of_attendees} / {guest.max_attendees} attendees
            </span>
            {guest.invitation_status === "confirmed" && (
              <span className="text-neutral-400">
                · {guest.vegetarian_attendees ?? 0} vegetarianos
              </span>
            )}
          </div>
          {guest.confirmation_notes && (
            <p className="text-xs text-neutral-500 italic">
              &ldquo;{guest.confirmation_notes}&rdquo;
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2">
          <p className="text-xs text-red-600">{error}</p>
        </div>
      )}

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {mode === "create" ? "Create guest" : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/guests")}
          disabled={isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
