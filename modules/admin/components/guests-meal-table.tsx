"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { clearGuestMealChoicesAction } from "@/modules/admin/actions/clear-guest-meal-choices";
import type { AdminGuestMealRow } from "@/modules/admin/queries/guest-meal-choices";

function DishCell({ name, diet }: { name: string; diet: string }) {
  if (name === "—") return <span className="text-neutral-400">—</span>;
  return (
    <div className="space-y-0.5">
      <span>{name}</span>
      {diet && (
        <span
          className={cn(
            "block text-[10px] font-medium uppercase tracking-wide",
            diet === "Vegetariano" ? "text-emerald-700" : "text-neutral-500"
          )}
        >
          {diet}
        </span>
      )}
    </div>
  );
}

function ClearMealButton({
  guestId,
  guestLabel,
  disabled,
}: {
  guestId: string;
  guestLabel: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClear() {
    const ok = window.confirm(
      `¿Borrar el menú de ${guestLabel}? El invitado podrá volver a elegir en la invitación.`
    );
    if (!ok) return;

    startTransition(async () => {
      const res = await clearGuestMealChoicesAction(guestId);
      if (res && "error" in res) {
        toast.error(res.error);
        return;
      }
      toast.success("Menú borrado.");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleClear}
      disabled={disabled || isPending}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "gap-1.5 text-red-700 hover:bg-red-50 hover:text-red-800"
      )}
    >
      <Trash2 className="h-3.5 w-3.5" />
      {isPending ? "Borrando…" : "Borrar menú"}
    </button>
  );
}

export function GuestsMealTable({ rows }: { rows: AdminGuestMealRow[] }) {
  const complete = rows.filter((r) => r.isComplete).length;
  const pending = rows.length - complete;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-neutral-600">
            Solo invitados confirmados de la boda religiosa.
            {" "}
            {complete} menú{complete !== 1 ? "s" : ""} completo{complete !== 1 ? "s" : ""}
            {pending > 0 && ` · ${pending} pendiente${pending !== 1 ? "s" : ""}`}
          </p>
        </div>
        <a
          href="/api/guests/meal-export"
          className={cn(buttonVariants({ variant: "default" }), "gap-2")}
        >
          <Download className="h-4 w-4" />
          Exportar Excel
        </a>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th className="px-4 py-3 font-medium">Invitado</th>
              <th className="px-4 py-3 font-medium">Grupo</th>
              <th className="px-4 py-3 font-medium">Mesa</th>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Vegetariano</th>
              <th className="px-4 py-3 font-medium">Entrada</th>
              <th className="px-4 py-3 font-medium">Principal</th>
              <th className="px-4 py-3 font-medium">Postre</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-neutral-500">
                  No hay invitados confirmados todavía.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={`${row.guestId}-${row.attendeeSlot}`} className="hover:bg-neutral-50/80">
                  <td className="px-4 py-3 font-medium text-neutral-900">{row.attendeeLabel}</td>
                  <td className="px-4 py-3 text-neutral-600">{row.familyGroup ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-neutral-600">
                    {row.tableLabel ?? "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-neutral-600">{row.attendeeSlot}</td>
                  <td className="px-4 py-3 text-neutral-700">
                    {row.isVegetarian === null ? "—" : row.isVegetarian ? "Sí" : "No"}
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    <DishCell name={row.entrada} diet={row.entradaDiet} />
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    <DishCell name={row.principal} diet={row.principalDiet} />
                  </td>
                  <td className="px-4 py-3 text-neutral-700">
                    <DishCell name={row.postre} diet={row.postreDiet} />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                        row.isComplete
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      )}
                    >
                      {row.isComplete ? "Completo" : "Pendiente"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {row.isComplete ? (
                      <ClearMealButton guestId={row.guestId} guestLabel={row.attendeeLabel} />
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
