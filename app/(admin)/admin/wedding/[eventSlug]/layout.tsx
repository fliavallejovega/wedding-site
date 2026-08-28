import { ensureMultiEventOrRedirect } from "@/lib/wedding-events/legacy-redirects";
import { resolveWeddingEventBySlug } from "@/lib/wedding-events/resolve-event-slug";
import { EventSlugChrome } from "@/modules/wedding/components/event-slug-chrome";

export default async function EventSlugLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  ensureMultiEventOrRedirect("/admin/wedding/dashboard");
  const event = await resolveWeddingEventBySlug(eventSlug);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 has-[>[data-seating-fullbleed]]:gap-0 has-[>[data-seating-fullbleed]]:min-h-0">
      <EventSlugChrome eventName={event.name} />
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
