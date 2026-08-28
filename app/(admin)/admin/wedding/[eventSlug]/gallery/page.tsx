import { requireAdmin } from "@/lib/auth/session";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import { EventGalleryAdmin } from "@/modules/admin/components/event-gallery-admin";

export const metadata = { title: "Galería en vivo — Boda" };

export default async function EventGalleryPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  await requireAdmin();
  const { eventSlug } = await params;
  const { event } = await resolveEventPageContext(eventSlug, "/admin/gallery");

  return (
    <EventGalleryAdmin
      weddingEventId={event.id}
      eventName={event.name}
      eventSlug={event.slug}
    />
  );
}
