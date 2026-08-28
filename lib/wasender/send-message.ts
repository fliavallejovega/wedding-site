/**
 * Send messages via WasenderAPI using a session-specific api_key.
 * The api_key is stored in whatsapp_sessions_config.api_key (DB).
 * Never expose it to the client.
 */

import {
  normalizeInternationalPhone,
  inferCountryCodeFromE164,
} from "@/lib/wasender/phone";
import { parseWasenderApiError } from "@/lib/wasender/errors";

const BASE_URL =
  process.env.WASENDER_API_BASE_URL ?? "https://www.wasenderapi.com";

/** @deprecated Use normalizeInternationalPhone from @/lib/wasender/phone */
export function normalizePhone(
  phone: string,
  defaultCountryCode = process.env.WASENDER_DEFAULT_COUNTRY_CODE ?? "507"
): string {
  return normalizeInternationalPhone(phone, defaultCountryCode);
}

/** Replace {{variable}} placeholders in a template string */
export function renderTemplate(
  template: string,
  vars: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? "");
}

export interface SendMessageOptions {
  sessionApiKey: string;
  to: string;
  text: string;
  imageUrl?: string | null;
  defaultCountryCode?: string;
  sessionPhone?: string | null;
}

function resolveCountryCode(
  defaultCountryCode?: string,
  sessionPhone?: string | null
): string {
  return (
    defaultCountryCode ??
    inferCountryCodeFromE164(sessionPhone) ??
    process.env.WASENDER_DEFAULT_COUNTRY_CODE ??
    "507"
  );
}

async function postWasenderMessage(
  sessionApiKey: string,
  body: Record<string, string>
): Promise<{ success: boolean; error?: string; messageId?: number }> {
  try {
    const res = await fetch(`${BASE_URL}/api/send-message`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionApiKey}`,
      },
      body: JSON.stringify(body),
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      return { success: false, error: parseWasenderApiError(json, res.status) };
    }

    return { success: true, messageId: json?.data?.msgId };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export async function sendWhatsAppMessage({
  sessionApiKey,
  to,
  text,
  imageUrl,
  defaultCountryCode,
  sessionPhone,
}: SendMessageOptions): Promise<{ success: boolean; error?: string; messageId?: number }> {
  const countryCode = resolveCountryCode(defaultCountryCode, sessionPhone);

  let normalizedTo: string;
  try {
    normalizedTo = normalizeInternationalPhone(to, countryCode);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Teléfono inválido.",
    };
  }

  const payload: Record<string, string> = { to: normalizedTo, text };
  if (imageUrl?.trim()) {
    payload.imageUrl = imageUrl.trim();
  }

  return postWasenderMessage(sessionApiKey, payload);
}

/** @deprecated Use sendWhatsAppMessage */
export async function sendWhatsAppText(
  options: SendMessageOptions
): Promise<{ success: boolean; error?: string; messageId?: number }> {
  return sendWhatsAppMessage(options);
}
