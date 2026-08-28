/**
 * Invitation emails via Resend.
 * Server-only — never import in client components.
 */
import { sendEmail } from "@/lib/email/resend";

export interface InvitationEmailVars {
  guest_name: string;
  invite_url: string;
  couple_names: string;
  wedding_date: string;
  /** Foto del hero (portada) — opcional; si está, encabeza el correo. */
  hero_image_url?: string;
}

function renderVars(template: string, vars: InvitationEmailVars): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return (vars as unknown as Record<string, string>)[key] ?? "";
  });
}

export async function sendInvitationEmail(
  to: string,
  vars: InvitationEmailVars,
  options?: { htmlTemplate?: string; guestId?: string }
): Promise<{ success: boolean; error?: string; messageId?: string }> {
  const defaultHtml = getDefaultInvitationHtml(Boolean(vars.hero_image_url));
  const html = renderVars(options?.htmlTemplate ?? defaultHtml, vars);
  const subject = `Tu invitación — ${vars.couple_names}`;

  const tags = options?.guestId
    ? [{ name: "guest_id", value: options.guestId }]
    : undefined;

  const result = await sendEmail({
    to,
    subject,
    html,
    fromName: vars.couple_names,
    tags,
  });

  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, messageId: result.messageId };
}

/**
 * Plantilla del correo con la paleta de la invitación "Memories" (crema cálido +
 * verde olivo/sage) y la foto del hero encabezando el mensaje.
 */
function getDefaultInvitationHtml(hasHero: boolean): string {
  // Paleta (inline, email-safe)
  const C = {
    bg: "#ECE6D8",
    card: "#FBF8F0",
    border: "#E4DDCD",
    olive: "#6E7B63",
    oliveDark: "#5A6650",
    heading: "#3B4030",
    body: "#5E5A4C",
    muted: "#8A8770",
    credBg: "#F2EDE1",
  };

  const heroBlock = hasHero
    ? `<tr><td style="padding:0;line-height:0;">
            <img src="{{hero_image_url}}" width="520" alt="" style="display:block;width:100%;max-width:520px;height:240px;object-fit:cover;border:0;border-bottom:1px solid ${C.border};" />
          </td></tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background-color:${C.bg};font-family:Georgia,'Times New Roman',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.bg};padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:${C.card};border:1px solid ${C.border};border-radius:14px;overflow:hidden;">

        ${heroBlock}

        <tr><td style="padding:44px 48px 36px;">

          <table width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="padding-bottom:22px;text-align:center;">
              <span style="display:inline-block;width:42px;height:1px;background-color:${C.olive};vertical-align:middle;"></span>
              &nbsp;<span style="color:${C.olive};font-size:13px;vertical-align:middle;">&#10022;</span>&nbsp;
              <span style="display:inline-block;width:42px;height:1px;background-color:${C.olive};vertical-align:middle;"></span>
            </td></tr>
          </table>

          <p style="text-align:center;font-family:Georgia,serif;font-style:italic;font-size:30px;color:${C.olive};margin:0 0 4px;">
            {{couple_names}}
          </p>
          <p style="text-align:center;font-family:Arial,sans-serif;font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:${C.muted};margin:0 0 28px;">
            {{wedding_date}}
          </p>

          <h1 style="text-align:center;font-family:Georgia,serif;font-size:23px;font-weight:normal;color:${C.heading};margin:0 0 14px;">
            Tienes una invitación
          </h1>
          <p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.75;color:${C.body};text-align:center;margin:0 0 30px;">
            Hola <strong style="color:${C.heading};">{{guest_name}}</strong>,<br/>
            con mucho cariño te invitamos a ser parte de este momento tan especial.
          </p>

          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:30px;">
            <tr><td style="background-color:${C.credBg};border:1px solid ${C.border};border-radius:10px;padding:20px 24px;">
              <p style="margin:0 0 10px;font-family:Arial,sans-serif;font-size:11px;color:${C.muted};text-transform:uppercase;letter-spacing:0.12em;">Cómo entrar</p>
              <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.7;color:${C.heading};">
                En la web, ingresa tu <strong>nombre completo</strong> tal como aparece aquí:<br/>
                <strong>{{guest_name}}</strong>
              </p>
              <p style="margin:12px 0 0;font-family:Arial,sans-serif;font-size:12px;line-height:1.6;color:${C.muted};">
                No necesitas contraseña.
              </p>
            </td></tr>
          </table>

          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:26px;">
            <tr><td style="text-align:center;">
              <a href="{{invite_url}}" style="display:inline-block;padding:15px 44px;background-color:${C.olive};color:#FBF8F0;font-family:Arial,sans-serif;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;text-decoration:none;font-weight:600;border-radius:999px;">
                Ver mi invitación
              </a>
            </td></tr>
          </table>

          <p style="text-align:center;font-family:Arial,sans-serif;font-size:11px;line-height:1.6;color:${C.muted};margin:0;">
            Si el botón no funciona, entra a:<br/>
            <a href="{{invite_url}}" style="color:${C.oliveDark};">{{invite_url}}</a>
          </p>

        </td></tr>

        <tr><td style="background-color:${C.credBg};border-top:1px solid ${C.border};padding:18px 48px;text-align:center;">
          <p style="margin:0;font-family:Arial,sans-serif;font-size:11px;color:${C.muted};letter-spacing:0.1em;text-transform:uppercase;">
            Con amor &nbsp;&#10022;&nbsp; {{couple_names}}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
