import { redirect } from "next/navigation";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { resolveWeddingEventBySlug } from "@/lib/wedding-events/resolve-event-slug";

export function ensureMultiEventOrRedirect(legacyPath: string) {
  if (!isMultiEventWeddingEnabled()) redirect(legacyPath);
}

export async function resolveEventPageContext(eventSlug: string, legacyPath: string) {
  ensureMultiEventOrRedirect(legacyPath);
  const event = await resolveWeddingEventBySlug(eventSlug);
  return { event };
}

export async function redirectLegacyWeddingRouteToPrimary(
  segment: "timeline" | "day-control" | "seating" | "bingo" | "gallery"
) {
  if (!isMultiEventWeddingEnabled()) return;
  const primary = await getPrimaryEvent();
  if (!primary) return;
  redirect(`/admin/wedding/${primary.slug}/${segment}`);
}

export async function redirectLegacySeatingToPrimary() {
  if (!isMultiEventWeddingEnabled()) return;
  const primary = await getPrimaryEvent();
  if (!primary) return;
  redirect(`/admin/wedding/${primary.slug}/seating`);
}
