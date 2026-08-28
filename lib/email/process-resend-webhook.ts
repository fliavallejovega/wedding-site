import type { WebhookEventPayload } from "resend";
import { adminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

type DeliveryLogUpdate =
  Database["public"]["Tables"]["invitation_delivery_logs"]["Update"];
type GuestEmailUpdate = Pick<
  Database["public"]["Tables"]["guests"]["Update"],
  "invitation_email_delivered_at" | "invitation_email_opened_at"
>;

type DeliveryLogRow = {
  id: string;
  guest_id: string;
  delivered_at: string | null;
  opened_at: string | null;
  clicked_at: string | null;
};

function guestIdFromTags(tags?: Record<string, string>): string | null {
  const id = tags?.guest_id?.trim();
  return id && id.length > 0 ? id : null;
}

async function findDeliveryLog(resendEmailId: string): Promise<DeliveryLogRow | null> {
  const { data } = await adminClient
    .from("invitation_delivery_logs")
    .select("id, guest_id, delivered_at, opened_at, clicked_at")
    .eq("provider_message_id", resendEmailId)
    .eq("channel", "email")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}

async function recordWebhookEvent(params: {
  svixId: string;
  event: WebhookEventPayload;
  guestId: string | null;
  deliveryLogId: string | null;
}) {
  if (!params.event.data || !("email_id" in params.event.data)) {
    return { duplicate: false as const };
  }

  const occurredAt =
    params.event.created_at ??
    params.event.data.created_at ??
    new Date().toISOString();

  const { error } = await adminClient.from("email_webhook_events").insert({
    svix_id: params.svixId,
    event_type: params.event.type,
    resend_email_id: params.event.data.email_id,
    guest_id: params.guestId,
    delivery_log_id: params.deliveryLogId,
    payload: params.event as unknown as Record<string, unknown>,
    occurred_at: occurredAt,
  });

  if (error?.code === "23505") {
    return { duplicate: true as const };
  }
  if (error) throw error;
  return { duplicate: false as const };
}

async function patchDeliveryLog(logId: string, patch: DeliveryLogUpdate) {
  const { error } = await adminClient
    .from("invitation_delivery_logs")
    .update(patch)
    .eq("id", logId);
  if (error) throw error;
}

async function patchGuestEmailTracking(guestId: string, patch: GuestEmailUpdate) {
  const { error } = await adminClient.from("guests").update(patch).eq("id", guestId);
  if (error) throw error;
}

export async function processResendWebhookEvent(
  event: WebhookEventPayload,
  svixId: string
): Promise<{ ok: true; duplicate?: boolean } | { ok: false; error: string }> {
  if (!event.data || !("email_id" in event.data)) {
    return { ok: true };
  }

  const emailData = event.data;
  const resendEmailId = emailData.email_id;
  const tagGuestId = guestIdFromTags(
    "tags" in emailData ? emailData.tags : undefined
  );
  const deliveryLog = await findDeliveryLog(resendEmailId);
  const guestId = tagGuestId ?? deliveryLog?.guest_id ?? null;

  const recorded = await recordWebhookEvent({
    svixId,
    event,
    guestId,
    deliveryLogId: deliveryLog?.id ?? null,
  });

  if (recorded.duplicate) {
    return { ok: true, duplicate: true };
  }

  const occurredAt =
    event.created_at ?? emailData.created_at ?? new Date().toISOString();

  const baseLogPatch: DeliveryLogUpdate = {
    last_event_type: event.type,
    last_event_at: occurredAt,
  };

  switch (event.type) {
    case "email.delivered": {
      if (deliveryLog && !deliveryLog.delivered_at) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          delivered_at: occurredAt,
        });
      } else if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, baseLogPatch);
      }
      if (guestId) {
        await patchGuestEmailTracking(guestId, {
          invitation_email_delivered_at: occurredAt,
        });
      }
      break;
    }
    case "email.opened": {
      if (deliveryLog && !deliveryLog.opened_at) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          opened_at: occurredAt,
        });
      } else if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, baseLogPatch);
      }
      if (guestId) {
        await patchGuestEmailTracking(guestId, {
          invitation_email_opened_at: occurredAt,
        });
      }
      break;
    }
    case "email.clicked": {
      if (deliveryLog && !deliveryLog.clicked_at) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          clicked_at: occurredAt,
        });
      } else if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, baseLogPatch);
      }
      break;
    }
    case "email.bounced": {
      const bounceMsg =
        "bounce" in event.data && event.data.bounce
          ? `${event.data.bounce.type}: ${event.data.bounce.message}`
          : "Email rebotado";
      if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          bounced_at: occurredAt,
          status: "failed",
          error_message: bounceMsg,
        });
      }
      break;
    }
    case "email.complained": {
      if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          complained_at: occurredAt,
        });
      }
      break;
    }
    case "email.failed": {
      const reason =
        "reason" in event.data && typeof event.data.reason === "string"
          ? event.data.reason
          : "Envío fallido";
      if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, {
          ...baseLogPatch,
          status: "failed",
          error_message: reason,
        });
      }
      break;
    }
    default:
      if (deliveryLog) {
        await patchDeliveryLog(deliveryLog.id, baseLogPatch);
      }
  }

  return { ok: true };
}
