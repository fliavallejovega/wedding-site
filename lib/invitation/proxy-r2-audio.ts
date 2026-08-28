/**
 * Reescribe URLs públicas de R2 a un proxy same-origin (/api/invitation-audio)
 * para que el reproductor no dependa de CORS ni de Content-Type caprichoso del bucket.
 */

export function getR2PublicHostname(): string | null {
  const raw = process.env.R2_PUBLIC_BASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw.trim()).hostname;
  } catch {
    return null;
  }
}

export function toInvitationAudioProxyUrl(absoluteUrl: string): string {
  const trimmed = absoluteUrl.trim();
  if (!trimmed) return trimmed;
  const allowed = getR2PublicHostname();
  if (!allowed) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") return trimmed;
    if (u.hostname !== allowed) return trimmed;
    return `/api/invitation-audio?u=${encodeURIComponent(trimmed)}`;
  } catch {
    return trimmed;
  }
}

export function withProxiedR2Audio<T extends { audio_url: string; reception_audio_url: string }>(
  content: T
): T {
  return {
    ...content,
    audio_url: toInvitationAudioProxyUrl(content.audio_url),
    reception_audio_url: toInvitationAudioProxyUrl(content.reception_audio_url),
  };
}
