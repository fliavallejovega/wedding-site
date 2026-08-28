import "server-only";

import { adminClient } from "@/lib/supabase/admin";

export type SupabaseKeepaliveResult =
  | { ok: true; checkedAt: string }
  | { ok: false; error: string; checkedAt: string };

/**
 * Ping mínimo a Postgres vía Supabase para registrar actividad del proyecto
 * (evita pausa por inactividad de 7 días en el plan gratuito).
 */
export async function pingSupabaseKeepalive(): Promise<SupabaseKeepaliveResult> {
  const checkedAt = new Date().toISOString();

  const { error } = await adminClient.from("site_settings").select("key").limit(1);

  if (error) {
    return { ok: false, error: error.message, checkedAt };
  }

  return { ok: true, checkedAt };
}
