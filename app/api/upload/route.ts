/**
 * POST /api/upload
 *
 * Multipart form fields:
 *   - file:          File (image/jpeg | image/png | image/webp | image/gif | image/heic)
 *   - prefix:        "media" | "gallery"
 *   - caption:       string (optional, gallery only)
 *   - uploader_name: string (optional, gallery public uploads only)
 *
 * Pipeline:
 *   1. Rate-limit por IP (amplio) y por usuario (estricto) — in-memory
 *   2. Auth check — required unless prefix=gallery AND gallery_public_uploads_enabled=true
 *   3. Zod validation (MIME type, file size)
 *   4. HEIC → JPEG conversion via sharp (if needed)
 *   5. Dimension extraction via sharp
 *   6. Upload buffer to Cloudflare R2
 *   7. Persist metadata to Supabase (cms_media or gallery_images)
 *
 * Credentials never reach the client.
 */

import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { uploadToR2 } from "@/lib/r2/client";
import { uploadSchema, ALLOWED_IMAGE_TYPES } from "@/lib/validations/upload";

// ─── Rate limiter (in-memory) ─────────────────────────────────────────────────

const RATE_LIMIT_WINDOW_MS = 60_000;
/**
 * Cupo por persona. El cupo por IP es mucho más alto a propósito: en la boda
 * todos los invitados salen por el WiFi del salón (una sola IP tras NAT), así
 * que un límite de 10/min por IP dejaría a la galería inutilizable durante la
 * fiesta. El límite estricto vive en la identidad del usuario.
 */
const RATE_LIMIT_MAX_PER_USER = 12;
const RATE_LIMIT_MAX_PER_IP = 120;

const counters = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(key: string, max: number): boolean {
  const now = Date.now();

  // Poda perezosa para que el Map no crezca sin límite en instancias calientes.
  if (counters.size > 5_000) {
    for (const [k, v] of counters) if (v.resetAt < now) counters.delete(k);
  }

  const entry = counters.get(key);
  if (!entry || entry.resetAt < now) {
    counters.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  if (entry.count >= max) return true;
  entry.count += 1;
  return false;
}

// ─── Handler ─────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  // 1. Rate limit por IP (cupo amplio: el salón comparte una sola IP)
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (isRateLimited(`ip:${ip}`, RATE_LIMIT_MAX_PER_IP)) {
    return NextResponse.json(
      { error: "Demasiadas subidas. Espera un minuto." },
      { status: 429 }
    );
  }

  // 2. Auth — get current user (may be null for public uploads)
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 3. Parse form first so we can check prefix before enforcing auth
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Datos del formulario no válidos." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const prefix = formData.get("prefix");
  const caption = formData.get("caption");
  const uploaderNameRaw = formData.get("uploader_name");
  const uploaderName =
    typeof uploaderNameRaw === "string" && uploaderNameRaw.trim().length > 0
      ? uploaderNameRaw.trim().slice(0, 80)
      : null;
  const sourceRaw = formData.get("source");
  const imageSource =
    typeof sourceRaw === "string" && sourceRaw === "bingo" ? "bingo" : "gallery";
  const weddingEventIdRaw = formData.get("wedding_event_id");
  const weddingEventId =
    typeof weddingEventIdRaw === "string" && weddingEventIdRaw.trim().length > 0
      ? weddingEventIdRaw.trim()
      : null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No se recibió ninguna imagen." }, { status: 400 });
  }

  // 4. Zod validation
  const parsed = uploadSchema.safeParse({
    type: file.type,
    size: file.size,
    prefix,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 422 }
    );
  }

  // Double-check MIME against allowed list
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return NextResponse.json(
      { error: "Formato de imagen no permitido." },
      { status: 422 }
    );
  }

  // 5. Auth enforcement
  // media prefix always requires auth.
  // gallery prefix allows unauthenticated when gallery_public_uploads_enabled = true.
  let isPublicUpload = false;
  if (!user) {
    if (parsed.data.prefix !== "gallery") {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    // Check public upload setting via adminClient (bypasses RLS for settings read)
    const { data: settingRow } = await adminClient
      .from("site_settings")
      .select("value")
      .eq("key", "gallery_public_uploads_enabled")
      .single();
    if (settingRow?.value !== "true") {
      return NextResponse.json({ error: "No autorizado." }, { status: 401 });
    }
    isPublicUpload = true;
  }

  // 5b. Rate limit estricto por identidad (o por IP si la subida es anónima)
  const rateKey = user ? `user:${user.id}` : `anon:${ip}`;
  if (isRateLimited(rateKey, RATE_LIMIT_MAX_PER_USER)) {
    return NextResponse.json(
      { error: "Demasiadas subidas seguidas. Espera un minuto." },
      { status: 429 }
    );
  }

  // 6. Buffer
  const arrayBuffer = await file.arrayBuffer();
  let buffer: Buffer = Buffer.from(new Uint8Array(arrayBuffer)) as Buffer;
  let mimeType: string = file.type;

  // 7. HEIC → JPEG conversion
  if (file.type === "image/heic") {
    try {
      buffer = await sharp(buffer).jpeg({ quality: 85 }).toBuffer();
      mimeType = "image/jpeg";
    } catch (err) {
      console.error("[upload] HEIC conversion failed:", err);
      return NextResponse.json(
        { error: "No pudimos procesar el archivo HEIC. Prueba a convertirlo a JPEG." },
        { status: 422 }
      );
    }
  }

  // 8. Extract dimensions
  let width: number | null = null;
  let height: number | null = null;
  try {
    const meta = await sharp(buffer).metadata();
    width = meta.width ?? null;
    height = meta.height ?? null;
  } catch (err) {
    console.warn("[upload] Could not extract image dimensions:", err);
  }

  // 9a. Tier de galería.
  //
  // El tier 'b' es la galería privada del Party Mode y SOLO la ven los invitados
  // de tipo B. Antes bastaba con que Party Mode estuviese activo para marcar
  // cualquier subida como 'b', así que las fotos de un invitado tipo A (o de una
  // subida pública) caían en un tier que su propio hub filtra: subían la foto y
  // desaparecía. El tier 'b' ahora requiere además que quien sube sea tipo B.
  const { data: partyModeRow } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", "party_mode_enabled")
    .maybeSingle();
  const partyModeEnabled = partyModeRow?.value === "true";

  let uploaderIsTypeB = false;
  if (partyModeEnabled && user) {
    const { data: profileRow } = await adminClient
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileRow?.id) {
      const { data: guestRow } = await adminClient
        .from("guests")
        .select("invitation_types(slug)")
        .eq("profile_id", profileRow.id)
        .eq("active", true)
        .is("deleted_at", null)
        .maybeSingle();
      uploaderIsTypeB =
        (guestRow as { invitation_types?: { slug?: string } | null } | null)
          ?.invitation_types?.slug === "invitation_type_b";
    }
  }

  const galleryTier: "a" | "b" = partyModeEnabled && uploaderIsTypeB ? "b" : "a";

  // 9. Upload to R2
  let uploadResult: { key: string; url: string; bucket: string };
  try {
    uploadResult = await uploadToR2(buffer, mimeType, parsed.data.prefix);
  } catch (err) {
    console.error("[upload] R2 upload failed:", err);
    return NextResponse.json(
      { error: "No se pudo subir la imagen. Inténtalo de nuevo." },
      { status: 500 }
    );
  }

  // 10. Persist metadata to Supabase
  if (parsed.data.prefix === "media") {
    const { error: dbError } = await supabase.from("cms_media").insert({
      key: uploadResult.key,
      url: uploadResult.url,
      bucket: uploadResult.bucket,
      mime_type: mimeType,
      size: file.size,
      uploaded_by: user!.id,
      width,
      height,
    });
    if (dbError) {
      console.error("[upload] cms_media insert failed:", dbError);
      return NextResponse.json(
        { error: "La imagen se subió pero no se pudo guardar. Inténtalo de nuevo." },
        { status: 500 }
      );
    }
  } else {
    // gallery prefix — check moderation setting
    const { data: settingRow } = await adminClient
      .from("site_settings")
      .select("value")
      .eq("key", "moderation_enabled")
      .single();
    const moderationEnabled = settingRow?.value === "true";

    // Public uploads use adminClient to bypass RLS (no auth.uid())
    const insertClient = isPublicUpload ? adminClient : supabase;

    const { data: insertedRow, error: dbError } = await insertClient
      .from("gallery_images")
      .insert({
        uploader_id: user?.id ?? null,
        uploader_name: uploaderName,
        key: uploadResult.key,
        url: uploadResult.url,
        caption:
          typeof caption === "string" && caption.length > 0 ? caption : null,
        status: moderationEnabled ? "pending" : "approved",
        gallery_tier: galleryTier,
        source: imageSource,
        wedding_event_id: weddingEventId,
        width,
        height,
      })
      .select("id, created_at")
      .single();
    if (dbError) {
      console.error("[upload] gallery_images insert failed:", dbError);
      return NextResponse.json(
        { error: "La imagen se subió pero no se pudo guardar. Inténtalo de nuevo." },
        { status: 500 }
      );
    }

    // El cliente necesita status y tier para pintar la foto al instante sin
    // depender de que llegue el evento de Realtime.
    return NextResponse.json(
      {
        url: uploadResult.url,
        key: uploadResult.key,
        id: insertedRow?.id ?? null,
        status: moderationEnabled ? "pending" : "approved",
        gallery_tier: galleryTier,
        created_at: insertedRow?.created_at ?? new Date().toISOString(),
        width,
        height,
      },
      { status: 201 }
    );
  }

  return NextResponse.json(
    { url: uploadResult.url, key: uploadResult.key },
    { status: 201 }
  );
}
