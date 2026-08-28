import { notFound } from "next/navigation";
import { getEventBySlug } from "./queries";
import type { WeddingEvent } from "./types";

/** Resolve an active wedding event by URL slug; 404 if missing/inactive. */
export async function resolveWeddingEventBySlug(slug: string): Promise<WeddingEvent> {
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  return event;
}
