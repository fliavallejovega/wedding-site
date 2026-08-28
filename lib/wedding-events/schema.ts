/** PostgREST / Supabase error when a table is not in the schema cache (migration not applied). */
export function isMultiEventSchemaMissing(error: {
  message?: string;
  code?: string;
} | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST205") return true;
  const msg = error.message ?? "";
  return (
    msg.includes("schema cache") &&
    (msg.includes("wedding_events") || msg.includes("guest_event_participation"))
  );
}

export const MULTI_EVENT_MIGRATION_HINT =
  "Aplica la migración 026_wedding_events_and_participation.sql (y 027) en Supabase antes de usar multi-evento.";
