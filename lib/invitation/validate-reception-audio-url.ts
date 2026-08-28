/**
 * Server-side validation for `reception_audio_url` (type B party track).
 * HTML5 audio needs a direct file URL, not share links.
 */
export function validateReceptionAudioUrlForSave(raw: unknown): string | null {
  const trimmed = String(raw ?? "").trim();
  if (trimmed === "") return null;

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return "La URL de música de fiesta no es válida.";
  }

  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return "La URL de música de fiesta debe ser http o https.";
  }

  const host = u.hostname.toLowerCase();
  const blocked = [
    "drive.google.com",
    "docs.google.com",
    "dropbox.com",
    "www.dropbox.com",
  ];
  if (blocked.some((h) => host === h || host.endsWith(`.${h}`))) {
    return "Usa un enlace directo al archivo (.mp3, .m4a o .wav), por ejemplo subido a R2; los enlaces de vista de Drive o Dropbox no funcionan en el reproductor.";
  }

  // Extension may sit before query/hash (e.g. R2 with ?v= or CDN params)
  const pathAndQuery = `${u.pathname}${u.search}`;
  const decodedPath = (() => {
    try {
      return decodeURIComponent(u.pathname);
    } catch {
      return u.pathname;
    }
  })();
  const extOk =
    /\.(mp3|m4a|wav)(?:$|[?#])/i.test(pathAndQuery) ||
    /\.(mp3|m4a|wav)$/i.test(decodedPath);
  if (!extOk) {
    return "La URL de fiesta debe incluir un archivo .mp3, .m4a o .wav (ruta o query permitida).";
  }

  return null;
}
