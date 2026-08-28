import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sendReminderEmail } from "@/lib/email/send-reminder";
import { sendWhatsAppMessage } from "@/lib/wasender/send-message";
import { getInvitationHeroImageUrl } from "@/lib/invitation/hero-image-url";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Cron diario: el DÍA ANTES de la boda envía un recordatorio (email + WhatsApp)
 * a todos los invitados que confirmaron asistencia.
 *
 * - Protegido con `CRON_SECRET` (header Authorization: Bearer ...), patrón Vercel.
 * - Idempotente: marca `wedding_reminder_sent_date` en site_settings para no
 *   reenviar el mismo día.
 * - `?force=1` salta la comprobación de fecha (para pruebas con auth válida).
 *
 * Programado en vercel.json (crons). Vercel lo invoca a diario; el handler
 * decide si hoy es la víspera.
 */
const SENT_KEY = "wedding_reminder_sent_date";

function todayPlusDaysUTC(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

export async function GET(request: Request) {
  // ── Auth (Vercel envía Authorization: Bearer <CRON_SECRET>) ──
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";

  // ── Settings: fecha y nombres ──
  const { data: settingsRows } = await adminClient
    .from("site_settings")
    .select("key, value")
    .in("key", ["couple_names", "wedding_date", SENT_KEY]);
  const settings = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, r.value]));

  const weddingDate = (settings["wedding_date"] ?? "").slice(0, 10);
  const coupleNames = settings["couple_names"] ?? "Los novios";

  if (!weddingDate) {
    return NextResponse.json({ skipped: true, reason: "no wedding_date" });
  }

  // ── ¿Es mañana la boda? ──
  const tomorrow = todayPlusDaysUTC(1);
  if (!force && weddingDate !== tomorrow) {
    return NextResponse.json({ skipped: true, reason: "not the eve", weddingDate, tomorrow });
  }

  // ── Idempotencia ──
  if (!force && settings[SENT_KEY] === weddingDate) {
    return NextResponse.json({ skipped: true, reason: "already sent", weddingDate });
  }

  // ── Invitados confirmados ──
  const { data: guests } = await adminClient
    .from("guests")
    .select("id, name, email, phone, invitation_status")
    .eq("invitation_status", "confirmed")
    .eq("active", true)
    .is("deleted_at", null);

  const heroImageUrl = await getInvitationHeroImageUrl();
  const inviteUrl = `${getSiteUrl()}/login`;

  const session = await adminClient
    .from("whatsapp_sessions_config")
    .select("api_key, phone_number")
    .eq("is_default", true)
    .maybeSingle();

  let emailSent = 0;
  let waSent = 0;
  let failed = 0;

  for (const g of guests ?? []) {
    // Email
    if (g.email) {
      const r = await sendReminderEmail(
        g.email,
        {
          guest_name: g.name,
          couple_names: coupleNames,
          wedding_date: weddingDate,
          invite_url: inviteUrl,
          hero_image_url: heroImageUrl ?? "",
        },
        { guestId: g.id }
      );
      if (r.success) emailSent++;
      else failed++;
    }

    // WhatsApp (best-effort, si hay sesión y teléfono)
    if (g.phone && session.data?.api_key) {
      const text =
        `Hola ${g.name} ✦ ¡Mañana nos casamos! Te esperamos para celebrar con nosotros. ` +
        `Revisa tu invitación aquí: ${inviteUrl}\n\nCon amor, ${coupleNames}`;
      const r = await sendWhatsAppMessage({
        sessionApiKey: session.data.api_key,
        to: g.phone,
        text,
        imageUrl: heroImageUrl ?? undefined,
        sessionPhone: session.data.phone_number,
      });
      if (r.success) waSent++;
      else failed++;
    }
  }

  // ── Marcar enviado (idempotencia) ──
  await adminClient
    .from("site_settings")
    .upsert(
      { key: SENT_KEY, value: weddingDate, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );

  return NextResponse.json({
    success: true,
    weddingDate,
    confirmedGuests: guests?.length ?? 0,
    emailSent,
    waSent,
    failed,
  });
}
