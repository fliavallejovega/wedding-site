"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Pencil, X, Users, RotateCcw, AlertTriangle } from "lucide-react";
import { updateBingoChallengeAction, resetBingoCompletionsAction } from "@/modules/bingo/actions/bingo";
import type { BingoChallenge } from "@/types/database";

const PAGE_LABELS: Record<number, string> = {
  1: "Momentos Especiales",
  2: "Conexiones",
  3: "La Fiesta",
  4: "La Pista (Party)",
  5: "El Brindis (Party)",
  6: "La Locura (Party)",
};

type Props = {
  challenges: BingoChallenge[];
  completionsByChallenge: Record<string, number>;
  eventName?: string;
  eventId: string;
};

export function BingoAdminClient({ challenges, completionsByChallenge, eventName, eventId }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [localChallenges, setLocalChallenges] = useState(challenges);
  const [isPending, startTransition] = useTransition();
  const [confirmReset, setConfirmReset] = useState(false);

  const pageNumbers = [...new Set(localChallenges.map((c) => c.page_number))].sort(
    (a, b) => a - b
  );
  const pages = pageNumbers.map((p) => ({
    pageNumber: p,
    label: PAGE_LABELS[p] ?? `Cartón ${p}`,
    challenges: localChallenges.filter((c) => c.page_number === p),
  }));

  function startEdit(c: BingoChallenge) {
    setEditing(c.id);
    setDrafts((prev) => ({ ...prev, [c.id]: c.text }));
  }

  function cancelEdit() {
    setEditing(null);
  }

  function saveEdit(id: string) {
    const text = (drafts[id] ?? "").trim();
    if (!text) return;
    startTransition(async () => {
      const result = await updateBingoChallengeAction(id, text);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setLocalChallenges((prev) =>
        prev.map((c) => (c.id === id ? { ...c, text } : c))
      );
      setEditing(null);
      toast.success("Reto actualizado.");
    });
  }

  function toggleActive(c: BingoChallenge) {
    startTransition(async () => {
      const result = await updateBingoChallengeAction(c.id, c.text, !c.is_active);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setLocalChallenges((prev) =>
        prev.map((ch) => (ch.id === c.id ? { ...ch, is_active: !ch.is_active } : ch))
      );
    });
  }

  function handleReset() {
    startTransition(async () => {
      const result = await resetBingoCompletionsAction(eventId);
      setConfirmReset(false);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.deleted === 0
          ? "No había completaciones que borrar."
          : `Reiniciado: ${result.deleted} completación${result.deleted !== 1 ? "es" : ""} eliminada${result.deleted !== 1 ? "s" : ""}.`
      );
    });
  }

  return (
    <div className="space-y-10">
      {/* Configuración */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="mb-1 text-sm font-semibold text-neutral-800">Configuración</h2>
        <p className="mb-4 text-xs text-neutral-500">
          Opciones de gestión del bingo. Útil durante pruebas o para empezar de cero el día del evento.
        </p>
        <div className="flex items-start gap-4 rounded-lg border border-red-100 bg-red-50 p-4">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-red-800">Reiniciar contador</p>
            <p className="mt-0.5 text-xs text-red-600">
              Elimina todas las completaciones de los invitados. Los retos y la configuración no se borran.
            </p>
            {confirmReset ? (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs font-medium text-red-700">¿Confirmar reinicio?</span>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Sí, reiniciar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  disabled={isPending}
                  className="inline-flex items-center rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:border-red-300 hover:bg-red-50"
              >
                <RotateCcw className="h-3 w-3" />
                Reiniciar contador
              </button>
            )}
          </div>
        </div>
      </section>

      {pages.map((page) => (
        <section key={page.pageNumber}>
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white">
              {page.pageNumber}
            </span>
            <h2 className="font-semibold text-neutral-800">{page.label}</h2>
            {page.challenges.some((c) => c.party_only) && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                Party
              </span>
            )}
          </div>
          <div className="grid gap-2">
            {page.challenges.map((c) => {
              const count = completionsByChallenge[c.id] ?? 0;
              const isEditing = editing === c.id;
              return (
                <div
                  key={c.id}
                  className={`rounded-xl border bg-white px-4 py-3 transition-all ${
                    c.is_active ? "border-neutral-200" : "border-neutral-100 opacity-60"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px] font-bold text-neutral-500">
                      {c.position}
                    </span>
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-start gap-2">
                          <textarea
                            className="w-full resize-none rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-neutral-500 focus:outline-none"
                            rows={2}
                            value={drafts[c.id] ?? c.text}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                            }
                            maxLength={200}
                            autoFocus
                          />
                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit(c.id)}
                              disabled={isPending}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white hover:bg-neutral-700 disabled:opacity-50"
                              aria-label="Guardar"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 hover:bg-neutral-50"
                              aria-label="Cancelar"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-neutral-800">{c.text}</p>
                      )}
                    </div>
                    {!isEditing && (
                      <div className="flex shrink-0 items-center gap-2">
                        {count > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            <Users className="h-3 w-3" />
                            {count}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 text-neutral-400 hover:border-neutral-300 hover:text-neutral-700"
                          aria-label="Editar"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(c)}
                          disabled={isPending}
                          className={`inline-flex h-7 items-center rounded-lg border px-2 text-xs font-medium transition-colors disabled:opacity-50 ${
                            c.is_active
                              ? "border-neutral-200 text-neutral-500 hover:border-red-200 hover:text-red-600"
                              : "border-emerald-200 text-emerald-700 hover:border-emerald-300"
                          }`}
                        >
                          {c.is_active ? "Desactivar" : "Activar"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
