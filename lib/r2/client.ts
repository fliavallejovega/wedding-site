/**
 * Cloudflare R2 client (S3-compatible).
 *
 * WARNING: Server-only. Never import from Client Components.
 * All credentials come from environment variables — never exposed to the browser.
 *
 * The S3Client is lazy-initialized on first use so that `next build` does not
 * throw when R2 env vars are absent from the build environment.
 */
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl as awsGetSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v4 as uuidv4 } from "uuid";

// ─── Lazy client factory ──────────────────────────────────────────────────────

let _r2: S3Client | null = null;

function getR2(): S3Client {
  if (_r2) return _r2;

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing Cloudflare R2 environment variables: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY"
    );
  }

  _r2 = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return _r2;
}

function getBucket(): string {
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) throw new Error("Missing R2_BUCKET_NAME environment variable.");
  return bucket;
}

function getPublicBaseUrl(): string {
  const url = process.env.R2_PUBLIC_BASE_URL;
  if (!url)
    throw new Error("Missing R2_PUBLIC_BASE_URL environment variable.");
  return url.replace(/\/$/, "");
}

// ─── Key / URL helpers ────────────────────────────────────────────────────────

export type StoragePrefix = "media" | "gallery" | "music";

/**
 * Generate a structured object key:
 *   {prefix}/{year}/{month}/{uuid}.{ext}
 */
export function generateStorageKey(prefix: StoragePrefix, ext: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const id = uuidv4();
  const cleanExt = ext.toLowerCase().replace(/^\./, "");
  return `${prefix}/${year}/${month}/${id}.${cleanExt}`;
}

/** @deprecated Use generateStorageKey instead */
export const generateR2Key = generateStorageKey;

/**
 * Build the public CDN URL for a stored object key.
 */
export function getPublicR2Url(key: string): string {
  return `${getPublicBaseUrl()}/${key}`;
}

// ─── Validation ───────────────────────────────────────────────────────────────

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

function getMaxBytes(): number {
  const mb = parseInt(process.env.MAX_UPLOAD_MB ?? "10", 10);
  return (isNaN(mb) ? 10 : mb) * 1024 * 1024;
}

/**
 * Validate a file's MIME type and size against allowed types and the
 * MAX_UPLOAD_MB env variable. Pure function — no I/O.
 */
export function validateImageFile(file: {
  type: string;
  size: number;
}): { valid: true } | { valid: false; error: string } {
  const maxBytes = getMaxBytes();
  const maxMb = maxBytes / 1024 / 1024;

  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: `File type not allowed. Accepted: ${ALLOWED_MIME_TYPES.join(", ")}`,
    };
  }

  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the maximum size of ${maxMb} MB.`,
    };
  }

  return { valid: true };
}

// ─── Upload ───────────────────────────────────────────────────────────────────

export interface UploadResult {
  key: string;
  url: string;
  bucket: string;
}

/**
 * Upload a buffer to R2. The key is generated automatically from the prefix
 * and MIME type. Returns the key, public URL, and bucket name.
 */
export async function uploadToR2(
  buffer: Buffer,
  mimeType: string,
  prefix: StoragePrefix
): Promise<UploadResult> {
  const bucket = getBucket();

  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "jpg",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
  };
  const ext = extMap[mimeType] ?? mimeType.split("/")[1] ?? "bin";
  const key = generateStorageKey(prefix, ext);

  await getR2().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      // La llave lleva un UUID y nunca se reescribe, así que el objeto es
      // inmutable. Sin esta cabecera R2 no manda Cache-Control y el navegador
      // (y el optimizador de imágenes) reaplican heurísticas: cada visita a la
      // galería volvía a descargar las mismas fotos.
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return { key, url: getPublicR2Url(key), bucket };
}

// ─── Delete ───────────────────────────────────────────────────────────────────

/**
 * Hard-delete an object from R2 by key.
 */
export async function deleteFromR2(key: string): Promise<void> {
  await getR2().send(
    new DeleteObjectCommand({
      Bucket: getBucket(),
      Key: key,
    })
  );
}

// ─── Signed URL ───────────────────────────────────────────────────────────────

/**
 * Generate a time-limited presigned URL for private bucket access.
 * Only needed if the bucket is not public — most use-cases should rely on
 * getPublicR2Url() instead.
 */
export async function getSignedUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<string> {
  return awsGetSignedUrl(
    getR2(),
    new GetObjectCommand({ Bucket: getBucket(), Key: key }),
    { expiresIn: expiresInSeconds }
  );
}

// ─── Misc helpers ─────────────────────────────────────────────────────────────

/**
 * Extract the lowercase extension from a filename.
 */
export function extFromFilename(filename: string): string {
  const parts = filename.split(".");
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
}
