import { requireAdmin } from "@/lib/auth/session";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { redirectLegacyWeddingRouteToPrimary } from "@/lib/wedding-events/legacy-redirects";
import { EventGalleryAdmin } from "@/modules/admin/components/event-gallery-admin";

export const metadata = { title: "Live Gallery — CMS" };

export default async function AdminGalleryPage() {
  await requireAdmin();

  if (isMultiEventWeddingEnabled()) {
    await redirectLegacyWeddingRouteToPrimary("gallery");
    return null;
  }

  const primary = await getPrimaryEvent();
  if (!primary) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-300 py-16 text-center">
        <p className="text-sm text-neutral-500">No hay evento de boda configurado.</p>
      </div>
    );
  }

  return (
    <EventGalleryAdmin
      weddingEventId={primary.id}
      eventName={primary.name}
      eventSlug={primary.slug}
    />
  );
}
