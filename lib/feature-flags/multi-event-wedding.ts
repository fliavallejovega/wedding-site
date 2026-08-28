/**
 * Multi-event wedding feature flag.
 * When false, app uses legacy single-event behavior (guests.* RSVP, global seating).
 */
export function isMultiEventWeddingEnabled(): boolean {
  return process.env.MULTI_EVENT_WEDDING_ENABLED === "true";
}
