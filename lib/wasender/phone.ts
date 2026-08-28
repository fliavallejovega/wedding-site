/** Digits only (no +). */
export function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function phonesMatch(a: string, b: string): boolean {
  return phoneDigits(a) === phoneDigits(b);
}

/**
 * Normalize user input to E.164 for WasenderAPI (+ and digits only).
 * Examples: "50664795352" → "+50664795352", "+506 6479-5352" → "+50664795352"
 */
export function normalizeInternationalPhone(
  input: string,
  defaultCountryCode = process.env.WASENDER_DEFAULT_COUNTRY_CODE ?? "507"
): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) {
    throw new Error("Ingresa un número de teléfono válido.");
  }

  if (trimmed.startsWith("+")) {
    return `+${digits}`;
  }

  // Already includes country code (e.g. 50664795352)
  if (digits.length >= 11) {
    return `+${digits}`;
  }

  const withoutLeadingZero = digits.replace(/^0+/, "");
  return `+${defaultCountryCode}${withoutLeadingZero}`;
}

/** Guess country code from a number that already includes it (e.g. session phone). */
export function inferCountryCodeFromE164(
  phone: string | null | undefined
): string | undefined {
  if (!phone) return undefined;
  const digits = phoneDigits(phone);
  const knownCodes = ["506", "507", "505", "503", "502", "57", "52", "1"];
  for (const cc of knownCodes) {
    if (digits.startsWith(cc)) {
      const rest = digits.slice(cc.length);
      if (rest.length >= 7 && rest.length <= 10) return cc;
    }
  }
  return undefined;
}
