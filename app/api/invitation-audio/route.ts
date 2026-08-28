import { NextRequest, NextResponse } from "next/server";
import { getR2PublicHostname } from "@/lib/invitation/proxy-r2-audio";

function resolveUpstream(u: string): URL | null {
  const allowedHost = getR2PublicHostname();
  if (!allowedHost) return null;
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (parsed.hostname !== allowedHost) return null;
    return parsed;
  } catch {
    return null;
  }
}

function audioContentType(pathname: string, upstream: string | null): string {
  const p = pathname.toLowerCase();
  if (p.endsWith(".mp3")) return "audio/mpeg";
  if (p.endsWith(".m4a")) return "audio/mp4";
  if (p.endsWith(".wav")) return "audio/wav";
  if (upstream && /^audio\//i.test(upstream)) return upstream;
  return upstream ?? "application/octet-stream";
}

/**
 * GET ?u=<url codificada> — solo URLs cuyo host coincide con R2_PUBLIC_BASE_URL.
 */
export async function GET(req: NextRequest) {
  const u = req.nextUrl.searchParams.get("u");
  if (!u || u.length > 4000) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const target = resolveUpstream(u);
  if (!target) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const upstreamHeaders = new Headers();
  const range = req.headers.get("range");
  if (range) upstreamHeaders.set("Range", range);

  let res: Response;
  try {
    res = await fetch(target.toString(), {
      headers: upstreamHeaders,
      redirect: "follow",
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "Fetch failed." }, { status: 502 });
  }

  if (!res.ok) {
    return new NextResponse(null, { status: 502, statusText: "Bad Gateway" });
  }

  const out = new Headers();
  const upstreamCt = res.headers.get("content-type");
  out.set("Content-Type", audioContentType(target.pathname, upstreamCt));

  const acceptRanges = res.headers.get("accept-ranges");
  if (acceptRanges) out.set("Accept-Ranges", acceptRanges);

  const contentLength = res.headers.get("content-length");
  if (contentLength) out.set("Content-Length", contentLength);

  const contentRange = res.headers.get("content-range");
  if (contentRange) out.set("Content-Range", contentRange);

  out.set("Cache-Control", "public, max-age=3600, s-maxage=3600");

  return new NextResponse(res.body, {
    status: res.status,
    headers: out,
  });
}
