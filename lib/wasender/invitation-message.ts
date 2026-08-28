import { renderTemplate } from "@/lib/wasender/send-message";

export interface WhatsAppInvitationVars {
  guest_name: string;
  invite_url: string;
  couple_names: string;
  wedding_date: string;
  wedding_time: string;
}

export const WHATSAPP_REQUIRED_TEMPLATE_VARIABLES = [
  { key: "guest_name", description: "Nombre del invitado" },
  { key: "couple_names", description: "Nombres de la pareja" },
  { key: "invite_url", description: "Enlace de acceso a la invitación" },
] as const;

export const WHATSAPP_OPTIONAL_TEMPLATE_VARIABLES = [
  { key: "wedding_date_line", description: "Fecha formateada (incluye 📅 si hay fecha)" },
  { key: "wedding_time", description: "Hora de la boda (texto libre)" },
  { key: "wedding_time_line", description: "Hora formateada (incluye 🕐 si hay hora)" },
] as const;

export const WHATSAPP_TEMPLATE_VARIABLES = [
  ...WHATSAPP_REQUIRED_TEMPLATE_VARIABLES,
  ...WHATSAPP_OPTIONAL_TEMPLATE_VARIABLES,
] as const;

/** Previous default — used to auto-migrate stored templates in site_settings. */
export const LEGACY_WHATSAPP_INVITATION_TEMPLATE = `✨ *Con amor, te invitamos*

Querido/a *{{guest_name}}*,

Es un honor para nosotros compartir contigo la alegría de un día que hemos soñado con mucho cariño. Nos encantaría que nos acompañaras en la celebración de nuestra boda.

💍 *{{couple_names}}*
{{wedding_date_line}}
{{wedding_time_line}}

En nuestra invitación digital podrás confirmar tu asistencia y *revisar el menú completo* para elegir tu comida del día de la boda.

🤍 *Tu acceso*
Entra con tu nombre completo, exactamente como aparece aquí:
*{{guest_name}}*

👉 {{invite_url}}

Con todo nuestro cariño,
*{{couple_names}}*`;

export const WHATSAPP_INVITATION_TEMPLATE = `✨ ¡Nos casamos! ✨

Hola {{guest_name}} 💛

Queremos que estés con nosotros en un día súper especial para nosotros. Nos encantaría compartir esta alegría contigo.

💍 {{couple_names}}
{{wedding_date_line}}

🔐 Confirma tu asistencia:
Entra aquí y pon tu nombre completo:
{{guest_name}}

👉 {{invite_url}}

¡Nos haría muy felices verte ahí! 🥂

Con cariño,
{{couple_names}} 💕`;

export function formatWeddingDateDisplay(dateStr: string): string {
  if (!dateStr.trim()) return "";
  const normalized = dateStr.includes("T") ? dateStr : `${dateStr}T12:00:00`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function buildWhatsAppInvitationMessage(
  vars: WhatsAppInvitationVars,
  template: string = WHATSAPP_INVITATION_TEMPLATE
): string {
  const weddingDate = formatWeddingDateDisplay(vars.wedding_date);
  const wedding_date_line = weddingDate
    ? `📅 ${weddingDate.charAt(0).toUpperCase()}${weddingDate.slice(1)}`
    : "";
  const wedding_time = vars.wedding_time.trim();
  const wedding_time_line = wedding_time ? `🕐 ${wedding_time}` : "";

  return renderTemplate(template, {
    ...vars,
    wedding_date_line,
    wedding_time,
    wedding_time_line,
  });
}
