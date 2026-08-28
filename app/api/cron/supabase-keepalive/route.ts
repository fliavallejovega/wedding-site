import { NextResponse } from "next/server";
import { authorizeCronRequest } from "@/lib/cron/authorize-cron";
import { pingSupabaseKeepalive } from "@/lib/supabase/keepalive";

/**
 * Cron diario: ping a Supabase para evitar pausa por inactividad (7 días).
 *
 * Programado en vercel.json. Vercel envía `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const unauthorized = authorizeCronRequest(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await pingSupabaseKeepalive();
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
