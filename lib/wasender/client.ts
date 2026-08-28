/**
 * WasenderAPI base client.
 * Uses WASENDER_PERSONAL_TOKEN for session management (CRUD).
 * For sending messages, use send-message.ts with the session-specific api_key.
 *
 * Never import this file in client components.
 */

const BASE_URL =
  process.env.WASENDER_API_BASE_URL ?? "https://www.wasenderapi.com";

export async function wasenderFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null }> {
  const token = process.env.WASENDER_PERSONAL_TOKEN;
  if (!token) {
    return { data: null, error: "WASENDER_PERSONAL_TOKEN not configured." };
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      const { parseWasenderApiError } = await import("./errors");
      return {
        data: null,
        error: parseWasenderApiError(json, res.status),
      };
    }

    return { data: (json?.data ?? json) as T, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}
