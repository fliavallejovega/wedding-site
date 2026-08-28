import { adminClient } from "@/lib/supabase/admin";

interface AuditLogParams {
  actorId: string;
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Write an audit log entry using the service-role client.
 * Bypasses RLS so it always succeeds regardless of calling context.
 * Server-only — never import from Client Components.
 */
export async function writeAuditLog(params: AuditLogParams): Promise<void> {
  const { actorId, action, entity, entityId, metadata } = params;

  const { error } = await adminClient.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity,
    entity_id: entityId ?? null,
    metadata: metadata ?? null,
  });

  if (error) {
    console.error("[audit] Failed to write audit log:", error.message);
  }
}
