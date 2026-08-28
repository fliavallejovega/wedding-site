/**
 * Email sending via Resend API.
 * Server-only — never import in client components.
 */
import { Resend } from "resend";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  /** Display name for the sender, e.g. couple names */
  fromName?: string;
  from?: string;
  /** Resend tags for webhook correlation (e.g. guest_id) */
  tags?: { name: string; value: string }[];
};

export type SendEmailResult =
  | { success: true; messageId: string }
  | { success: false; error: string };

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY no está configurada");
  }
  return new Resend(apiKey);
}

export function getResendFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
}

export function formatResendFrom(fromName?: string, fromEmail?: string): string {
  const email = fromEmail ?? getResendFromEmail();
  const name = fromName?.trim();
  if (!name) return email;
  return `${name} <${email}>`;
}

export async function sendEmail({
  to,
  subject,
  html,
  fromName,
  from,
  tags,
}: SendEmailInput): Promise<SendEmailResult> {
  try {
    const resend = getResendClient();
    const { data, error } = await resend.emails.send({
      from: formatResendFrom(fromName, from),
      to,
      subject,
      html,
      tags,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data?.id) {
      return { success: false, error: "Resend no devolvió un id de mensaje" };
    }

    return { success: true, messageId: data.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error al enviar con Resend",
    };
  }
}

/** Primer envío de prueba (Hello World). */
export async function sendHelloWorldTestEmail(
  to = "fliavallejovega@gmail.com"
): Promise<SendEmailResult> {
  return sendEmail({
    to,
    subject: "Hello World",
    html: "<p>Congrats on sending your <strong>first email</strong>!</p>",
  });
}
