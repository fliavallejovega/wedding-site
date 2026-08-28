import "server-only";

import { adminClient } from "@/lib/supabase/admin";

/** Marca el primer acceso del invitado (idempotente). */
export async function recordGuestFirstLogin(guestId: string): Promise<void> {
  const now = new Date().toISOString();
  await adminClient
    .from("guests")
    .update({ first_login_at: now, updated_at: now })
    .eq("id", guestId)
    .is("first_login_at", null);
}
