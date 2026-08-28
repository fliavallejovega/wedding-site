import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { EventContentForm } from "@/modules/admin/components/event-content-form";
import { EventPhotosManager } from "@/modules/admin/components/event-photos-manager";
import { SharedInvitationContentSection } from "@/modules/admin/components/shared-invitation-content-section";
import { PartyContentSection } from "@/modules/admin/components/party-content-section";
import { coerceStylePreset } from "@/lib/theme/presets";

export const metadata = { title: "Contenido por evento — CMS" };

export default async function EventContentPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  await requireAdmin();
  const { eventSlug } = await params;

  const { data: event } = await adminClient
    .from("wedding_events")
    .select("id, name, slug, event_date, event_time")
    .eq("slug", eventSlug)
    .single();

  if (!event) notFound();

  const [{ data: contentRows }, { data: photos }, { data: presetRow }] = await Promise.all([
    adminClient
      .from("wedding_event_content")
      .select("key, value")
      .eq("wedding_event_id", event.id),
    adminClient
      .from("wedding_event_photos")
      .select("id, url, caption, display_order, memories_section")
      .eq("wedding_event_id", event.id)
      .order("display_order"),
    adminClient
      .from("site_settings")
      .select("value")
      .eq("key", "invitation_style_preset")
      .maybeSingle(),
  ]);

  const eventContentInitial = Object.fromEntries(
    (contentRows ?? []).map((r) => [r.key, r.value ?? ""])
  );

  const isReligious = eventSlug === "religious";
  const isMemories = coerceStylePreset(presetRow?.value) === "memories";

  return (
    <div className="max-w-3xl">
      <Link
        href="/admin/content"
        className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800 mb-4"
      >
        <ChevronLeft className="h-4 w-4" />
        Contenido
      </Link>

      <h1 className="text-2xl font-semibold text-neutral-900 mb-1">
        Contenido — {event.name}
      </h1>
      <p className="text-sm text-neutral-500 mb-8">
        Invitación compartida, detalles de <span className="font-mono">{event.slug}</span>
        {isReligious ? " y fiesta privada." : "."}
      </p>

      <SharedInvitationContentSection
        eventSlug={eventSlug}
        weddingEventId={event.id}
        eventContentInitial={eventContentInitial}
        eventPhotos={(photos ?? []) as import("@/types/database").InvitationPhoto[]}
      />

      {!isMemories && (
        <section className="mb-10">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4">
            Detalles del evento — {event.name}
          </h2>
          <p className="text-sm text-neutral-500 mb-4">
            Campos específicos de esta boda. Lo que dejes vacío hereda del contenido
            compartido.
          </p>
          <EventContentForm weddingEventId={event.id} initial={eventContentInitial} />
        </section>
      )}

      {isReligious && <PartyContentSection />}

      {!isMemories && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4">
            Galería del evento
          </h2>
          <EventPhotosManager
            weddingEventId={event.id}
            photos={(photos ?? []) as { id: string; url: string; caption: string | null }[]}
          />
        </section>
      )}
    </div>
  );
}
