const TRANSLATIONS: Record<string, string> = {
  "The phone number has already been taken.":
    "Ese número ya tiene una sesión en Wasender. Recarga la página o usa Eliminar en la sesión existente.",
  "You have reached your WhatsApp session limit. Please upgrade your plan to add more sessions.":
    "Alcanzaste el límite de sesiones de tu plan en Wasender. Elimina una sesión o mejora el plan.",
  "The phone number must be a valid international phone number with digits only and an optional leading +.":
    "Usa formato internacional: +50664795352 (solo dígitos y + al inicio).",
  "The provided JID does not exist on WhatsApp.":
    "Ese número no tiene WhatsApp o está mal escrito. Usa formato internacional, ej: +50664795352.",
};

export function translateWasenderError(message: string): string {
  return TRANSLATIONS[message] ?? message;
}

export function parseWasenderApiError(
  json: unknown,
  status: number
): string {
  const body = json as {
    message?: string;
    errors?: Record<string, string[]>;
  };

  if (body.errors) {
    const first = Object.values(body.errors).flat()[0];
    if (first) return translateWasenderError(first);
  }

  if (body.message) return translateWasenderError(body.message);
  return `Error de WasenderAPI (${status}).`;
}

export function isPhoneAlreadyTakenError(message: string): boolean {
  return (
    message.includes("already been taken") ||
    message.includes("ya tiene una sesión")
  );
}
