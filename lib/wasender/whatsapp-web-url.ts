/** Enlace wa.me / WhatsApp Web con mensaje precargado (solo dígitos en el número). */
export function buildWhatsAppWebSendUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) {
    throw new Error("Número de teléfono inválido.");
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
