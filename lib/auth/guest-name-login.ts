import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import { normalizeGuestNameForMatch } from "@/lib/auth/guest-name-match";
import { recordGuestFirstLogin } from "@/lib/auth/record-guest-login";

const NOT_FOUND_ERROR =
  "No encontramos tu invitación. Revisa que el nombre sea el de tu invitación.";
const DUPLICATE_ERROR =
  "Hay varios invitados con ese nombre. Contacta a los organizadores.";
const GENERIC_ERROR = "No pudimos iniciar sesión. Intenta de nuevo.";

async function ensureGuestAuthReady(
  guestId: string,
  authUserId: string
): Promise<boolean> {
  const { data: profile } = await adminClient
    .from("profiles")
    .select("id, role")
    .eq("user_id", authUserId)
    .maybeSingle();

  let profileId = profile?.id ?? null;

  if (!profileId) {
    const { data: created, error } = await adminClient
      .from("profiles")
      .insert({ user_id: authUserId, role: "viewer" })
      .select("id")
      .single();
    if (error || !created) return false;
    profileId = created.id;
  }

  const { data: guest } = await adminClient
    .from("guests")
    .select("profile_id")
    .eq("id", guestId)
    .single();

  if (guest && guest.profile_id !== profileId) {
    await adminClient.from("guests").update({ profile_id: profileId }).eq("id", guestId);
  }

  return true;
}

export async function signInGuestByExactName(
  rawName: string,
  supabase: SupabaseClient<Database>
): Promise<{ error: string } | { success: true }> {
  const trimmed = rawName.trim();
  if (trimmed.length < 3) {
    return { error: NOT_FOUND_ERROR };
  }

  // Evita conflictos si había otra sesión abierta (p. ej. admin).
  await supabase.auth.signOut();

  const { data: guests, error } = await adminClient
    .from("guests")
    .select("id, name, technical_email, approval_status")
    .eq("active", true)
    .is("deleted_at", null)
    .eq("approval_status", "approved")
    .not("technical_email", "is", null);

  if (error) return { error: GENERIC_ERROR };

  const needle = normalizeGuestNameForMatch(trimmed);
  const matches = (guests ?? []).filter(
    (g) => normalizeGuestNameForMatch(g.name) === needle
  );

  if (matches.length === 0) return { error: NOT_FOUND_ERROR };
  if (matches.length > 1) return { error: DUPLICATE_ERROR };

  const guest = matches[0]!;
  const email = guest.technical_email!;

  const { data: linkData, error: linkError } = await adminClient.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  const hashedToken = linkData?.properties?.hashed_token;
  if (linkError || !hashedToken) {
    return { error: GENERIC_ERROR };
  }

  const { data: sessionData, error: otpError } = await supabase.auth.verifyOtp({
    token_hash: hashedToken,
    type: "email",
  });

  if (otpError || !sessionData.user) return { error: GENERIC_ERROR };

  const ready = await ensureGuestAuthReady(guest.id, sessionData.user.id);
  if (!ready) return { error: GENERIC_ERROR };

  await recordGuestFirstLogin(guest.id);

  return { success: true };
}
