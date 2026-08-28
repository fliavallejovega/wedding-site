/**
 * POST /api/upload/audio
 * Admin-only. MP3/WAV/M4A → Cloudflare R2 (prefix music/), metadata en cms_media.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uploadToR2 } from "@/lib/r2/client";
import { audioUploadFormSchema } from "@/lib/validations/audio-upload";
import { logAudioDebug } from "@/lib/admin/debug-audio-upload";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("user_id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }

  const parsed = audioUploadFormSchema.safeParse({
    type: file.type,
    size: file.size,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validación fallida." },
      { status: 422 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(new Uint8Array(arrayBuffer)) as Buffer;

  let uploadResult: { key: string; url: string; bucket: string };
  try {
    uploadResult = await uploadToR2(buffer, file.type, "music");
  } catch (err) {
    console.error("[upload/audio] R2 failed:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }

  const insertPayload = {
    key: uploadResult.key,
    url: uploadResult.url,
    bucket: uploadResult.bucket,
    mime_type: file.type,
    size: file.size,
    uploaded_by: user.id,
    width: null as number | null,
    height: null as number | null,
    original_filename: file.name.slice(0, 240),
  };

  const { error: dbError } = await supabase.from("cms_media").insert(insertPayload);

  if (dbError) {
    console.error("[upload/audio] cms_media insert failed:", dbError);
    return NextResponse.json(
      { error: "Archivo subido pero no se pudo guardar el registro." },
      { status: 500 }
    );
  }

  logAudioDebug("[upload/audio] ok", {
    mime: file.type,
    size: file.size,
    key: uploadResult.key,
    url: uploadResult.url,
  });

  return NextResponse.json(
    {
      url: uploadResult.url,
      key: uploadResult.key,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
    },
    { status: 201 }
  );
}
