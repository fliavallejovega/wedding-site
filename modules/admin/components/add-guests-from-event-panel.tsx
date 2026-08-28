"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { bulkInviteGuestsToEvent } from "@/modules/admin/actions/participation";

type CandidateGuest = {
  id: string;
  name: string;
  side: string | null;
  family_group: string | null;
  approval_status: string;
};

interface Props {
  candidates: CandidateGuest[];
  sourceEventName: string;
  targetEventName: string;
  targetEventId: string;
  sourceEventId: string;
}

const APPROVAL_LABELS: Record<string, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  rejected: "Rechazado",
};

export function AddGuestsFromEventPanel({
  candidates,
  sourceEventName,
  targetEventName,
  targetEventId,
  sourceEventId,
}: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();

  const allSelected = candidates.length > 0 && selected.size === candidates.length;

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(candidates.map((g) => g.id)));
    }
  }

  function invite(ids: string[]) {
    if (!ids.length) {
      toast.error("Selecciona al menos un invitado.");
      return;
    }

    startTransition(async () => {
      const result = await bulkInviteGuestsToEvent(ids, targetEventId, sourceEventId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `${result.added ?? ids.length} invitado${(result.added ?? ids.length) !== 1 ? "s" : ""} añadido${(result.added ?? ids.length) !== 1 ? "s" : ""} a ${targetEventName}`
      );
      setSelected(new Set());
      router.refresh();
    });
  }

  if (candidates.length === 0) return null;

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">
            Añadir desde {sourceEventName}
          </h2>
          <p className="text-xs text-neutral-600 mt-1 max-w-xl">
            {candidates.length} invitado{candidates.length !== 1 ? "s" : ""} de{" "}
            {sourceEventName} aún no están en {targetEventName}. Selecciona y añádelos
            a este evento.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            disabled={pending}
            onClick={() => invite(candidates.map((g) => g.id))}
            className={cn(buttonVariants({ variant: "outline" }), "h-8 text-xs")}
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Añadir todos ({candidates.length})
          </button>
          <button
            type="button"
            disabled={pending || selected.size === 0}
            onClick={() => invite([...selected])}
            className={cn(buttonVariants({ variant: "default" }), "h-8 text-xs gap-1.5")}
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            Añadir seleccionados ({selected.size})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-emerald-100 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 border-b border-neutral-100">
            <tr>
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Seleccionar todos"
                  className="rounded border-neutral-300"
                />
              </th>
              {["Nombre", "Lado", "Grupo", "Estado"].map((h) => (
                <th
                  key={h}
                  className="px-3 py-2.5 text-left text-xs font-medium text-neutral-500 uppercase"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {candidates.map((g) => (
              <tr key={g.id} className="hover:bg-neutral-50/80">
                <td className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={selected.has(g.id)}
                    onChange={() => toggleOne(g.id)}
                    aria-label={`Seleccionar ${g.name}`}
                    className="rounded border-neutral-300"
                  />
                </td>
                <td className="px-3 py-2.5">
                  <Link
                    href={`/admin/guests/${g.id}`}
                    className="font-medium text-neutral-900 hover:underline"
                  >
                    {g.name}
                  </Link>
                </td>
                <td className="px-3 py-2.5 capitalize text-neutral-500">{g.side ?? "—"}</td>
                <td className="px-3 py-2.5 text-neutral-500">{g.family_group ?? "—"}</td>
                <td className="px-3 py-2.5 text-neutral-500">
                  {APPROVAL_LABELS[g.approval_status] ?? g.approval_status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
