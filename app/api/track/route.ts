import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { isAnalyticsKind } from "@/lib/wedding-events/analytics";

/**
 * Per-event engagement tracking endpoint (gap #8).
 *
 * Writes through the user-session Supabase client so RLS enforces that the
 * caller is an authenticated guest invited to the target event and may only
 * attribute their own guest_id (see migration 030). No-ops when the multi-event
 * flag is OFF.
 */
export async function POST(request: NextRequest) {
  if (!isMultiEventWeddingEnabled()) {
    return NextResponse.json({ ok: false, reason: "disabled" }, { status: 200 });
  }

  let body: { weddingEventId?: string; kind?: string; guestId?: string | null; metadata?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "bad_json" }, { status: 400 });
  }

  const { weddingEventId, kind } = body;
  if (!weddingEventId || typeof weddingEventId !== "string") {
    return NextResponse.json({ ok: false, reason: "missing_event" }, { status: 400 });
  }
  if (!isAnalyticsKind(kind)) {
    return NextResponse.json({ ok: false, reason: "bad_kind" }, { status: 400 });
  }

  const supabase = await createClient();

  // Must be authenticated (RLS would reject anon anyway).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, reason: "unauthenticated" }, { status: 401 });
  }

  const metadata =
    body.metadata && typeof body.metadata === "object"
      ? (body.metadata as Record<string, unknown>)
      : null;

  const { error } = await supabase.from("event_analytics").insert({
    wedding_event_id: weddingEventId,
    guest_id: body.guestId ?? null,
    kind,
    metadata,
  });

  if (error) {
    // RLS rejection or schema missing — fail soft, tracking is best-effort.
    return NextResponse.json({ ok: false, reason: error.message }, { status: 200 });
  }

  return NextResponse.json({ ok: true });
}
