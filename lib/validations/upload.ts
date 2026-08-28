import { z } from "zod";

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
] as const;

/** Resolved at module load time from MAX_UPLOAD_MB env var (default 10 MB). */
export const MAX_FILE_SIZE_BYTES =
  (parseInt(process.env.MAX_UPLOAD_MB ?? "10", 10) || 10) * 1024 * 1024;

// Estos mensajes llegan tal cual al invitado en el móvil (el cliente pinta
// `body.error`), así que van en español como el resto de la UI.
export const uploadSchema = z.object({
  type: z.enum(ALLOWED_IMAGE_TYPES, {
    error: `Formato no admitido. Acepta: ${ALLOWED_IMAGE_TYPES.join(", ")}.`,
  }),
  size: z.number().max(MAX_FILE_SIZE_BYTES, {
    message: `La imagen supera el máximo de ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.`,
  }),
  prefix: z.enum(["media", "gallery"] as const),
});

export type UploadInput = z.infer<typeof uploadSchema>;
