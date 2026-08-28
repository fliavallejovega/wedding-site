import { z } from "zod";

export const ALLOWED_AUDIO_MIME = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/x-m4a",
] as const;

export function getMaxAudioBytes(): number {
  const mb = parseInt(process.env.MAX_AUDIO_UPLOAD_MB ?? "25", 10);
  return (isNaN(mb) ? 25 : mb) * 1024 * 1024;
}

export const audioUploadFormSchema = z
  .object({
    type: z.string(),
    size: z.number().positive(),
  })
  .superRefine((data, ctx) => {
    if (!(ALLOWED_AUDIO_MIME as readonly string[]).includes(data.type)) {
      ctx.addIssue({
        code: "custom",
        message: `Tipo no permitido. Usa: ${ALLOWED_AUDIO_MIME.join(", ")}`,
        path: ["type"],
      });
    }
    const max = getMaxAudioBytes();
    if (data.size > max) {
      ctx.addIssue({
        code: "custom",
        message: `El archivo supera el máximo de ${Math.round(max / 1024 / 1024)} MB.`,
        path: ["size"],
      });
    }
  });
