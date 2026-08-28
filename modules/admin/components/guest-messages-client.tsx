"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X, MessageSquareQuote } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GuestMessageRow } from "@/modules/admin/queries/guest-messages";
import type { InvitationStatus } from "@/types/database";

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "No asiste",
};

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-800 border-yellow-200",
  confirmed: "bg-green-50 text-green-800 border-green-200",
  declined: "bg-red-50 text-red-700 border-red-200",
};

type StatusFilter = "all" | InvitationStatus;

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function GuestMessagesClient({ messages }: { messages: GuestMessageRow[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.guestName.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q) ||
        (m.familyGroup?.toLowerCase().includes(q) ?? false) ||
        (m.username?.toLowerCase().includes(q) ?? false) ||
        (m.invitationTypeName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [messages, search, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = { all: messages.length, pending: 0, confirmed: 0, declined: 0 };
    for (const m of messages) counts[m.status] += 1;
    return counts;
  }, [messages]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, mensaje o grupo…"
            className="w-full rounded-lg border border-neutral-200 bg-white py-2.5 pr-9 pl-9 text-sm text-neutral-800 outline-none transition-colors focus:border-neutral-400 focus:ring-1 focus:ring-neutral-300"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "all" as const, label: "Todos" },
              { value: "confirmed" as const, label: "Confirmados" },
              { value: "declined" as const, label: "No asisten" },
              { value: "pending" as const, label: "Pendientes" },
            ] as const
          ).map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                statusFilter === value
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300"
              )}
            >
              {label}
              <span className="ml-1.5 tabular-nums opacity-70">{statusCounts[value]}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-sm text-neutral-500">
        {filtered.length === messages.length
          ? `${messages.length} mensaje${messages.length !== 1 ? "s" : ""}`
          : `${filtered.length} de ${messages.length} mensajes`}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <MessageSquareQuote className="mx-auto h-10 w-10 text-neutral-300" />
          <p className="mt-4 text-sm font-medium text-neutral-600">
            {messages.length === 0
              ? "Aún no hay mensajes de invitados"
              : "Ningún mensaje coincide con la búsqueda"}
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            {messages.length === 0
              ? "Aparecerán aquí cuando alguien escriba en el campo opcional al confirmar asistencia."
              : "Prueba con otro término o quita los filtros."}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {filtered.map((m) => (
            <li
              key={m.entryId}
              className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/guests/${m.id}`}
                      className="font-semibold text-neutral-900 hover:underline"
                    >
                      {m.guestName}
                    </Link>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        STATUS_COLORS[m.status]
                      )}
                    >
                      {STATUS_LABELS[m.status]}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
                    {m.username && <span>@{m.username}</span>}
                    {m.familyGroup && <span>Grupo: {m.familyGroup}</span>}
                    {m.eventName && <span>{m.eventName}</span>}
                    {m.invitationTypeName && <span>{m.invitationTypeName}</span>}
                    <span>{formatDate(m.respondedAt)}</span>
                  </div>
                </div>
                <Link
                  href={`/admin/guests/${m.id}`}
                  className="shrink-0 text-xs text-neutral-400 hover:text-neutral-700"
                >
                  Ver invitado →
                </Link>
              </div>
              <blockquote className="mt-4 border-l-2 border-neutral-200 pl-4 text-sm leading-relaxed whitespace-pre-wrap text-neutral-700">
                {m.message}
              </blockquote>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
