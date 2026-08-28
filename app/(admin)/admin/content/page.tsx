import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { CalendarHeart, ChevronRight } from "lucide-react";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";

export const metadata = { title: "Contenido — CMS" };

export default async function ContentPage() {
  await requireAdmin();

  const multiEvent = isMultiEventWeddingEnabled();
  const events = multiEvent ? await getWeddingEventsAdmin() : [];

  return (
    <div>
      <h1 className="text-2xl font-semibold text-neutral-900 mb-2">Contenido</h1>
      <p className="text-sm text-neutral-500 mb-6">
        Edita el contenido de cada boda. Cada evento incluye la invitación compartida
        (Type A) más los detalles específicos del evento. La fiesta privada (Type B)
        solo se configura en Religiosa.
      </p>

      {multiEvent && events.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-3">
            Bodas
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {events.map((ev) => (
              <Link
                key={ev.id}
                href={`/admin/content/event/${ev.slug}`}
                className="group flex items-center gap-4 rounded-xl border border-neutral-200 bg-white p-5 hover:border-neutral-400 hover:shadow-sm transition-all"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 group-hover:bg-rose-100 transition-colors">
                  <CalendarHeart className="h-5 w-5 text-rose-500" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-neutral-900">{ev.name}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {ev.is_primary ? "Principal" : "Secundario"} ·{" "}
                    <span className="font-mono">{ev.slug}</span>
                    {ev.slug === "religious" && (
                      <span className="ml-1 text-amber-700">· incluye fiesta B</span>
                    )}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-neutral-700 transition-colors" />
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          No hay eventos configurados o el modo multi-evento está desactivado.
        </div>
      )}
    </div>
  );
}
