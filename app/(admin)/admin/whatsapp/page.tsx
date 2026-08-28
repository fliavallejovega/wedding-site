import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site-url";
import { reconcileWhatsAppSessions } from "@/lib/wasender/sync-db-sessions";
import { getWasenderSessions } from "@/lib/wasender/sessions";
import { getWhatsAppInvitationTemplate } from "@/lib/wasender/invitation-template-settings";
import { getWhatsAppWeddingDetails } from "@/lib/wasender/wedding-details";
import { getWhatsAppInvitationImagePreset } from "@/lib/wasender/invitation-image";
import { getInvitationHeroImageUrl } from "@/lib/invitation/hero-image-url";
import { WHATSAPP_INVITATION_TEMPLATE } from "@/lib/wasender/invitation-message";
import { WhatsAppSessionsClient } from "@/modules/admin/components/whatsapp-sessions-client";
import { WhatsAppInvitationTemplateEditor } from "@/modules/admin/components/whatsapp-invitation-template-editor";

export const metadata = { title: "WhatsApp — CMS" };

export default async function WhatsAppPage() {
  await requireAdmin();

  const tokenConfigured = Boolean(process.env.WASENDER_PERSONAL_TOKEN?.trim());
  const { data: remoteSessions, error: remoteError } = tokenConfigured
    ? await getWasenderSessions()
    : { data: null, error: "WASENDER_PERSONAL_TOKEN no configurado." };

  const sessions = tokenConfigured
    ? await reconcileWhatsAppSessions()
    : (
        await adminClient
          .from("whatsapp_sessions_config")
          .select(
            "id, external_session_id, name, phone_number, status, is_default, created_at"
          )
          .order("created_at", { ascending: false })
      ).data ?? [];

  const [
    { data: settingsRows },
    invitationTemplate,
    weddingDetails,
    presetImageUrl,
    fallbackImageUrl,
  ] = await Promise.all([
    adminClient
      .from("site_settings")
      .select("key, value")
      .in("key", ["couple_names", "wedding_date", "whatsapp_wedding_time"]),
    getWhatsAppInvitationTemplate(),
    getWhatsAppWeddingDetails(),
    getWhatsAppInvitationImagePreset(),
    getInvitationHeroImageUrl(),
  ]);

  const settings = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, r.value]));
  const presetWeddingTime = settings.whatsapp_wedding_time ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">WhatsApp</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Gestiona sesiones y el mensaje de invitación por WhatsApp.
        </p>
      </div>

      <WhatsAppInvitationTemplateEditor
        initialTemplate={invitationTemplate}
        defaultTemplate={WHATSAPP_INVITATION_TEMPLATE}
        initialWeddingTime={presetWeddingTime || weddingDetails.wedding_time}
        initialImageUrl={presetImageUrl}
        fallbackImageUrl={fallbackImageUrl ?? ""}
        previewVars={{
          guest_name: "María García",
          invite_url: `${getSiteUrl()}/login`,
          couple_names: weddingDetails.couple_names,
          wedding_date: weddingDetails.wedding_date,
          wedding_time: presetWeddingTime || weddingDetails.wedding_time,
        }}
      />

      <WhatsAppSessionsClient
        sessions={sessions}
        wasenderApiOk={tokenConfigured && !remoteError}
        wasenderApiError={remoteError}
        remoteSessionCount={remoteSessions?.length ?? 0}
      />
    </div>
  );
}
