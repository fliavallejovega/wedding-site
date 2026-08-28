/**
 * Temporary trace for invitation CMS audio upload → save → preview.
 * Set NEXT_PUBLIC_DEBUG_AUDIO_UPLOAD=0 to silence even in development.
 */
function audioInstrumentationEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_DEBUG_AUDIO_UPLOAD === "0") return false;
  return (
    process.env.NEXT_PUBLIC_DEBUG_AUDIO_UPLOAD === "1" ||
    process.env.NODE_ENV === "development"
  );
}

export function logAudioDebug(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[audio-debug]", ...args);
}

export function logAudioState(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[AUDIO STATE]", ...args);
}

export function logAudioHydration(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[AUDIO HYDRATION]", ...args);
}

export function logAudioReset(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[AUDIO RESET]", ...args);
}

export function logAudioSave(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[AUDIO SAVE]", ...args);
}

export function logAudioTab(...args: unknown[]): void {
  if (!audioInstrumentationEnabled()) return;
  console.log("[AUDIO TAB]", ...args);
}
