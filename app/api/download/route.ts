/**
 * GET /api/download?url=<encoded>&name=<filename>
 *
 * Server-side proxy that fetches an image from R2 and returns it
 * with Content-Disposition: attachment so the browser downloads it
 * directly instead of opening a new tab.
 *
 * Validates that the URL belongs to the configured R2 public base
 * to prevent SSRF abuse.
 */

import { NextRequest, NextResponse } from "next/server";

const R2_BASE = process.env.R2_PUBLIC_BASE_URL ?? "";

const FALLBACK_FILENAME = "foto-boda.jpg";

function sanitizeFilename(raw: string | null): string {
  if (!raw) return FALLBACK_FILENAME;
  const cleaned = raw
    .replace(/[\r\n"\\/]/g, "")
    .replace(/[^\w.\- ]/g, "")
    .trim()
    .slice(0, 100);
  return cleaned || FALLBACK_FILENAME;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const rawUrl = searchParams.get("url");
  // El nombre viaja en la query, así que se reflejaría tal cual en la cabecera
  // Content-Disposition. Nos quedamos con un conjunto seguro de caracteres para
  // que no se pueda inyectar comillas ni saltos de línea en la cabecera.
  const name = sanitizeFilename(searchParams.get("name"));

  if (!rawUrl) {
    return NextResponse.json({ error: "Missing url param." }, { status: 400 });
  }

  // SSRF guard — only proxy our own R2 bucket
  if (!R2_BASE || !rawUrl.startsWith(R2_BASE)) {
    return NextResponse.json({ error: "URL not allowed." }, { status: 403 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(rawUrl, { cache: "no-store" });
  } catch {
    return NextResponse.json({ error: "Failed to reach resource." }, { status: 502 });
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: "Resource unavailable." }, { status: 502 });
  }

  const contentType = upstream.headers.get("Content-Type") ?? "image/jpeg";
  const body = await upstream.arrayBuffer();

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type":        contentType,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control":       "private, max-age=86400",
    },
  });
}
