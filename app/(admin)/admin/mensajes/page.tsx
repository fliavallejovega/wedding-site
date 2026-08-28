import { requireAdmin } from "@/lib/auth/session";
import { fetchGuestMessages } from "@/modules/admin/queries/guest-messages";
import { GuestMessagesClient } from "@/modules/admin/components/guest-messages-client";

export const metadata = { title: "Mensajes — CMS" };
export const dynamic = "force-dynamic";

export default async function MensajesPage() {
  await requireAdmin();
  const { messages, error } = await fetchGuestMessages();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Mensajes</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Mensajes opcionales que los invitados dejan al confirmar su asistencia (incluye notas por
          evento en bodas civil y religiosa).
        </p>
        {error && (
          <p className="mt-2 text-sm text-red-700">Error al cargar mensajes: {error}</p>
        )}
      </div>

      <GuestMessagesClient messages={messages} />
    </div>
  );
}
