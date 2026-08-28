import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sendWhatsAppMessage } from "@/lib/wasender/send-message";
import { buildWhatsAppInvitationMessage } from "@/lib/wasender/invitation-message";
import { getWhatsAppInvitationTemplate } from "@/lib/wasender/invitation-template-settings";
import { getWhatsAppWeddingDetails } from "@/lib/wasender/wedding-details";
import { getSiteUrl } from "@/lib/site-url";
import { getWhatsAppInvitationImageUrl } from "@/lib/wasender/invitation-image";

const FOLLOWUP_DAYS = 3;

/**
 * Cron diario: reenvía la invitación por WhatsApp si pasaron 3+ días desde el
 * primer envío y el invitado no ha iniciado sesión o sigue con RSVP pendiente.
 * Una sola vez por invitado (`whatsapp_followup_sent_at`).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const cutoff = new Date(Date.now() - FOLLOWUP_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { data: guests, error } = await adminClient
    .from("guests")
    .select(
      "id, name, phone, username, approval_status, invitation_status, whatsapp_sent_at, whatsapp_followup_sent_at, first_login_at"
    )
    .eq("approval_status", "approved")
    .eq("active", true)
    .is("deleted_at", null)
    .not("phone", "is", null)
    .not("username", "is", null)
    .not("whatsapp_sent_at", "is", null)
    .lte("whatsapp_sent_at", cutoff)
    .is("whatsapp_followup_sent_at", null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: pendingParts } = await adminClient
    .from("guest_event_participation")
    .select("guest_id")
    .eq("invited", true)
    .eq("rsvp_status", "pending");

  const pendingEventGuestIds = new Set((pendingParts ?? []).map((p) => p.guest_id));

  const targets = (guests ?? []).filter((g) => {
    const noLogin = !g.first_login_at;
    const rsvpPending = g.invitation_status === "pending" || pendingEventGuestIds.has(g.id);
    return noLogin || rsvpPending;
  });

  const session = await adminClient
    .from("whatsapp_sessions_config")
    .select("api_key, phone_number")
    .eq("is_default", true)
    .maybeSingle();

  if (!session.data?.api_key) {
    return NextResponse.json({ skipped: true, reason: "no whatsapp session" });
  }

  const settings = await getWhatsAppWeddingDetails();
  const waImageUrl = await getWhatsAppInvitationImageUrl();
  const waTemplate = await getWhatsAppInvitationTemplate();
  const inviteUrl = `${getSiteUrl()}/login`;

  let sent = 0;
  let failed = 0;

  for (const g of targets) {
    const message = buildWhatsAppInvitationMessage(
      {
        guest_name: g.name,
        invite_url: inviteUrl,
        couple_names: settings.couple_names,
        wedding_date: settings.wedding_date,
        wedding_time: settings.wedding_time,
      },
      waTemplate
    );

    const result = await sendWhatsAppMessage({
      sessionApiKey: session.data.api_key,
      to: g.phone!,
      text: message,
      imageUrl: waImageUrl,
      sessionPhone: session.data.phone_number,
    });

    await adminClient.from("invitation_delivery_logs").insert({
      guest_id: g.id,
      channel: "whatsapp",
      status: result.success ? "sent" : "failed",
      provider: "wasenderapi",
      provider_message_id: result.messageId?.toString() ?? null,
      error_message: result.error ?? null,
      sent_at: result.success ? new Date().toISOString() : null,
    });

    if (result.success) {
      sent++;
      const now = new Date().toISOString();
      await adminClient
        .from("guests")
        .update({
          whatsapp_sent_at: now,
          whatsapp_followup_sent_at: now,
        })
        .eq("id", g.id);
    } else {
      failed++;
    }

    await new Promise((r) => setTimeout(r, 650));
  }

  return NextResponse.json({
    success: true,
    eligible: targets.length,
    sent,
    failed,
    cutoff,
  });
}
