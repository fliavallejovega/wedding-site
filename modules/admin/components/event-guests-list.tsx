import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getEventBySlug } from "@/lib/wedding-events/queries";
import {
  deriveEventRsvpKpisFromRows,
  getEventRsvpAdminRows,
} from "@/lib/wedding-events/event-scoped-queries";
import type { InvitationStatus } from "@/types/database";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700",
  confirmed: "bg-green-50 text-green-700",
  declined: "bg-red-50 text-red-600",
};

export async function EventGuestsList({ eventSlug }: { eventSlug: string }) {
  await requireAdmin();
  const event = await getEventBySlug(eventSlug);
  if (!event) return null;

  const rows = await getEventRsvpAdminRows(event.id);
  const kpis = deriveEventRsvpKpisFromRows(rows);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Invitados — {event.name}</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{rows.length} invitados a este evento</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/guests" className={cn(buttonVariants({ variant: "outline" }))}>
            Todos
          </Link>
          <Link href="/admin/guests/new" className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}>
            <Plus className="h-4 w-4" />
            Nuevo
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat label="Invitados" value={kpis.totalInvited} />
        <MiniStat label="Confirmados" value={kpis.confirmed} accent="green" />
        <MiniStat label="Pendientes" value={kpis.pending} accent="yellow" />
        <MiniStat label="Declinados" value={kpis.declined} accent="red" />
      </div>

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 border-b">
            <tr>
              {["Nombre", "Usuario", "RSVP", "Asistentes", "Notas"].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">
                  No hay invitados para este evento.
                </td>
              </tr>
            ) : (
              rows.map((g) => (
                <tr key={g.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/guests/${g.id}`} className="font-medium hover:underline">
                      {g.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500">{g.username ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[g.status]}`}>
                      {g.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {g.attendees} / {g.max}
                  </td>
                  <td className="px-4 py-3 text-neutral-500 max-w-[200px] truncate">
                    {g.notes ?? "—"}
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

function MiniStat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: "green" | "yellow" | "red";
}) {
  const colors = {
    green: "text-green-700 bg-green-50 border-green-100",
    yellow: "text-yellow-700 bg-yellow-50 border-yellow-100",
    red: "text-red-700 bg-red-50 border-red-100",
  };
  return (
    <div
      className={`rounded-lg border px-3 py-3 text-center ${accent ? colors[accent] : "bg-white border-neutral-200"}`}
    >
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-xs mt-0.5 opacity-75">{label}</p>
    </div>
  );
}

/** True when param is an event slug route (religious, civil, …) not a guest UUID. */
export async function isEventGuestsRoute(param: string): Promise<boolean> {
  if (!isMultiEventWeddingEnabled()) return false;
  const event = await getEventBySlug(param);
  return !!event?.is_active;
}
