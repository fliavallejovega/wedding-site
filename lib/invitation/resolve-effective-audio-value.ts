import type { InvitationContent } from "@/modules/invitation/queries";

/** Single lane: main (ceremony) vs party (reception). */
export type AudioLane = "main" | "party";

/**
 * Explicit draft: `dirty === false` → follow server hydration; `dirty === true` → use `currentUrl` (may be "").
 */
export type AudioDraftSlice = {
  currentUrl: string | null;
  dirty: boolean;
};

export type AudioDraftsState = {
  main: AudioDraftSlice;
  party: AudioDraftSlice;
};

export const INITIAL_AUDIO_DRAFT_SLICE: AudioDraftSlice = {
  currentUrl: null,
  dirty: false,
};

export function createInitialAudioDraftsState(): AudioDraftsState {
  return {
    main: { ...INITIAL_AUDIO_DRAFT_SLICE },
    party: { ...INITIAL_AUDIO_DRAFT_SLICE },
  };
}

/**
 * Server-side alias resolution (same rule as normalizeInvitationContent map):
 * MAIN: audio_url || main_audio_file_url
 * PARTY: reception_audio_url || party_audio_file_url
 *
 * Reads raw `mergedStringMap` first, then falls back to normalized `InvitationContent` fields.
 */
export function resolveServerAudioUrl(
  lane: AudioLane,
  content: InvitationContent,
  mergedStringMap: Record<string, string>
): string {
  if (lane === "main") {
    const fromMap =
      (mergedStringMap["audio_url"] ?? "").trim() ||
      (mergedStringMap["main_audio_file_url"] ?? "").trim();
    return (fromMap || content.audio_url || "").trim();
  }
  const fromMap =
    (mergedStringMap["reception_audio_url"] ?? "").trim() ||
    (mergedStringMap["party_audio_file_url"] ?? "").trim();
  return (fromMap || content.reception_audio_url || "").trim();
}

/**
 * Single source of truth for CMS: hidden inputs, controlled field value, submit payload.
 */
export function resolveEffectiveAudioValue(
  lane: AudioLane,
  content: InvitationContent,
  mergedStringMap: Record<string, string>,
  slice: AudioDraftSlice
): string {
  if (slice.dirty) {
    return slice.currentUrl ?? "";
  }
  return resolveServerAudioUrl(lane, content, mergedStringMap);
}
