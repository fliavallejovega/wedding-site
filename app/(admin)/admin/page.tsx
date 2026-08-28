import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { fetchAdminGuestsForDashboard } from "@/modules/admin/queries/list-guests";
import { CountdownWidget } from "@/modules/admin/components/countdown-widget";
import { RsvpOverviewPanelLoader } from "@/modules/admin/components/rsvp-overview-panel-loader";
import {
  Users,
  FileText,
  Image,
  GalleryHorizontal,
  Settings,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  CalendarCheck,
} from "lucide-react";
import type { InvitationStatus } from "@/types/database";

export const metadata = { title: "Dashboard — CMS" };

type GuestRow = {
  id: string;
  name: string;
  username: string | null;
  invitation_status: InvitationStatus;
  number_of_attendees: number;
  vegetarian_attendees: number;
  is_vegetarian: boolean | null;
  max_attendees: number;
  confirmed_at: string | null;
  declined_at: string | null;
  invitation_types?: { name: string } | null;
};

const STATUS_COLORS: Record<InvitationStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
  confirmed: "bg-green-50 text-green-700 border-green-200",
  declined: "bg-red-50 text-red-600 border-red-200",
};

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  declined: "Declinó",
};

export default async function AdminDashboardPage() {
  const actor = await requireAdmin();
  const supabase = await createClient();

  const [
    { count: galleryApprovedCount },
    { count: galleryPendingCount },
    { count: mediaCount },
    { data: settingsRows },
    guestFetch,
  ] = await Promise.all([
    supabase
      .from("gallery_images")
      .select("*", { count: "exact", head: true })
      .eq("status", "approved"),
    supabase
      .from("gallery_images")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("cms_media")
      .select("*", { count: "exact", head: true })
      .is("deleted_at", null),
    supabase
      .from("site_settings")
      .select("key, value")
      .in("key", ["couple_names", "wedding_date", "gallery_enabled"]),
    fetchAdminGuestsForDashboard(),
  ]);

  const s = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, r.value]));
  const rows = guestFetch.guests;

  // RSVP stats
  const confirmed = rows.filter((g) => g.invitation_status === "confirmed");
  const pending = rows.filter((g) => g.invitation_status === "pending");
  const declined = rows.filter((g) => g.invitation_status === "declined");
  const totalAttendees = confirmed.reduce((sum, g) => sum + (g.number_of_attendees ?? 0), 0);
  const totalVegetarians = guestFetch.pendingFamilyMigrations
    ? confirmed.reduce((sum, g) => sum + (g.vegetarian_attendees ?? 0), 0)
    : rows.filter((g) => g.invitation_status === "confirmed" && g.is_vegetarian === true).length;

  const galleryStats = [
    {
      label: "Fotos aprobadas",
      value: galleryApprovedCount ?? 0,
      href: "/admin/gallery",
      icon: GalleryHorizontal,
    },
    {
      label: "Fotos pendientes",
      value: galleryPendingCount ?? 0,
      href: "/admin/gallery",
      icon: Clock,
      highlight: (galleryPendingCount ?? 0) > 0,
    },
    {
      label: "Archivos de media",
      value: mediaCount ?? 0,
      href: "/admin/media",
      icon: Image,
    },
  ];

  const quickLinks = [
    { href: "/admin/guests/new", label: "Nuevo invitado", icon: Users },
    { href: "/admin/content", label: "Editar contenido", icon: FileText },
    { href: "/admin/gallery", label: "Galería", icon: GalleryHorizontal },
    { href: "/admin/settings", label: "Configuración", icon: Settings },
  ];

  return (
    <div className="space-y-10">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Dashboard</h1>
        {s["couple_names"] && (
          <p className="text-sm text-neutral-500 mt-0.5">
            {s["couple_names"]}
            {s["wedding_date"] && (
              <> · {new Date(s["wedding_date"]).toLocaleDateString("es-MX", { dateStyle: "long" })}</>
            )}
          </p>
        )}
        {guestFetch.error && (
          <p className="mt-2 text-sm text-red-700">
            Error al cargar invitados: {guestFetch.error}
          </p>
        )}
        {guestFetch.pendingFamilyMigrations && (
          <p className="mt-2 text-sm text-amber-700">
            Migraciones 035/036 pendientes: la lista funciona en modo compatible. Aplícalas en Supabase para grupos familiares.
          </p>
        )}
      </div>

      {/* ── RSVP stats ─────────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wide">
          Confirmación de asistencia (RSVP)
        </h2>
        <p className="text-xs text-neutral-500 -mt-2">
          Solo cuenta la respuesta del invitado en la invitación — no la aprobación interna de acceso.
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          <RsvpStat label="Total invitados" value={rows.length} icon={Users} />
          <RsvpStat label="Confirmaron" value={confirmed.length} icon={CheckCircle2} accent="green" />
          <RsvpStat label="Sin confirmar" value={pending.length} icon={HelpCircle} accent="yellow" />
          <RsvpStat label="No asisten" value={declined.length} icon={XCircle} accent="red" />
          <RsvpStat label="Asistentes totales" value={totalAttendees} icon={CalendarCheck} accent="blue" />
          <RsvpStat label="Vegetarianos" value={totalVegetarians} icon={CalendarCheck} accent="green" />
        </div>
      </section>

      <RsvpOverviewPanelLoader
        viewAllHref="/admin/guests?rsvp=pending"
        preloadedLegacyGuests={rows.map((g) => ({
          id: g.id,
          name: g.name,
          username: g.username,
          family_group: g.family_group,
          approval_status: g.approval_status,
          invitation_status: g.invitation_status,
          number_of_attendees: g.number_of_attendees,
          max_attendees: g.max_attendees,
          confirmation_notes: g.confirmation_notes ?? null,
        }))}
      />

      {/* ── RSVP table ─────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wide">
            Lista de invitados
          </h2>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-neutral-400 py-8 text-center">
            Aún no hay invitados registrados.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-neutral-200">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr>
                  {["Nombre", "Usuario", "Tipo", "Estado", "Asistentes", "Vegetarianos", "Fecha"].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-medium text-neutral-500 uppercase tracking-wide"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {rows.map((guest) => (
                  <tr key={guest.id} className="hover:bg-neutral-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-neutral-800">
                      <Link
                        href={`/admin/guests/${guest.id}`}
                        className="hover:underline"
                      >
                        {guest.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-400 font-mono text-xs">
                      {guest.username ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-neutral-500 text-xs">
                      {guest.invitation_types?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-full ${STATUS_COLORS[guest.invitation_status as InvitationStatus]}`}
                      >
                        {STATUS_LABELS[guest.invitation_status as InvitationStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-600 text-xs">
                      {guest.number_of_attendees} / {guest.max_attendees}
                    </td>
                    <td className="px-4 py-3 text-neutral-600 text-xs">
                      {guest.invitation_status === "confirmed" && guest.is_vegetarian === true
                        ? 1
                        : guest.invitation_status === "confirmed" && guest.vegetarian_attendees > 0
                          ? guest.vegetarian_attendees
                          : "—"}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 text-xs">
                      {guest.confirmed_at
                        ? new Date(guest.confirmed_at).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                          })
                        : guest.declined_at
                        ? new Date(guest.declined_at).toLocaleDateString("es-MX", {
                            day: "2-digit",
                            month: "short",
                          })
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Gallery & media stats ───────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wide">
          Galería y media
        </h2>
        {s["gallery_enabled"] === "true" && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
            Galería activa
          </span>
        )}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {galleryStats.map(({ label, value, href, icon: Icon, highlight }) => (
            <Link
              key={label}
              href={href}
              className={`rounded-xl border bg-white p-5 shadow-sm hover:shadow-md transition-shadow ${
                highlight ? "border-amber-300" : "border-neutral-200"
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <Icon className={`h-4 w-4 ${highlight ? "text-amber-500" : "text-neutral-400"}`} />
              </div>
              <p className={`text-3xl font-bold ${highlight ? "text-amber-600" : "text-neutral-900"}`}>
                {value}
              </p>
              <p className="text-xs text-neutral-500 mt-1">{label}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Quick actions ───────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wide">
          Acciones rápidas
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col items-center gap-2 rounded-xl border border-neutral-200 bg-white p-4 hover:border-neutral-400 hover:shadow-sm transition-all text-center"
            >
              <Icon className="h-5 w-5 text-neutral-600" />
              <span className="text-xs font-medium text-neutral-700">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <p className="text-xs text-neutral-400">Sesión como {actor.email}</p>
      <CountdownWidget />
    </div>
  );
}

/* ── RSVP stat card ──────────────────────────────────────────────────────── */

function RsvpStat({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  accent?: "green" | "yellow" | "red" | "blue";
}) {
  const colors = {
    green: { text: "text-green-600", bg: "bg-green-50", icon: "text-green-400" },
    yellow: { text: "text-yellow-600", bg: "bg-yellow-50", icon: "text-yellow-400" },
    red: { text: "text-red-600", bg: "bg-red-50", icon: "text-red-400" },
    blue: { text: "text-blue-600", bg: "bg-blue-50", icon: "text-blue-400" },
  };
  const c = accent ? colors[accent] : { text: "text-neutral-900", bg: "bg-white", icon: "text-neutral-400" };

  return (
    <div className={`rounded-lg border border-neutral-200 ${c.bg} px-4 py-4`}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide">{label}</p>
        <Icon className={`h-4 w-4 ${c.icon}`} />
      </div>
      <p className={`text-2xl font-semibold ${c.text}`}>{value}</p>
    </div>
  );
}
