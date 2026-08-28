"use server";

import { revalidatePath } from "next/cache";
import type { User } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { generateGuestPassword } from "@/lib/auth/guest-password";

// ── Username generation ───────────────────────────────────────────────────────

function removeDiacritics(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function generateBaseUsername(name: string): string {
  const parts = name.toLowerCase().trim().split(/\s+/);
  if (parts.length === 1) return removeDiacritics(parts[0]).slice(0, 20);
  const first = removeDiacritics(parts[0]).slice(0, 1);
  const last = removeDiacritics(parts[parts.length - 1]).slice(0, 15);
  return `${first}${last}`;
}

/** Respects guest usernames and technical_email claimed by other guests (incl. orphans in Auth handled later). */
async function getUniqueUsernameForGuest(base: string, guestId: string): Promise<string> {
  const { data: existing } = await adminClient
    .from("guests")
    .select("username")
    .like("username", `${base}%`)
    .is("deleted_at", null);

  const taken = new Set(
    (existing ?? []).map((g) => g.username).filter((u): u is string => Boolean(u))
  );

  const otherGuestUsesTechnicalEmail = async (email: string): Promise<boolean> => {
    const { data } = await adminClient
      .from("guests")
      .select("id")
      .eq("technical_email", email)
      .is("deleted_at", null)
      .maybeSingle();
    return !!(data && data.id !== guestId);
  };

  const tryCandidate = async (candidate: string): Promise<boolean> => {
    if (!candidate || taken.has(candidate)) return false;
    const email = `${candidate}@guest.local`;
    if (await otherGuestUsesTechnicalEmail(email)) return false;
    return true;
  };

  if (await tryCandidate(base)) return base;

  for (let i = 2; i <= 999; i++) {
    const candidate = `${base}${i}`;
    if (await tryCandidate(candidate)) return candidate;
  }
  return `${base}_${Date.now()}`;
}

// ── Auth helpers (approve flow) ─────────────────────────────────────────────

const MAX_AUTH_USER_LIST_PAGES = 50;

async function findAuthUserByEmail(email: string): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  let page = 1;
  const perPage = 1000;

  for (let i = 0; i < MAX_AUTH_USER_LIST_PAGES; i++) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users) return null;
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === normalized);
    if (hit) return hit;
    if (data.nextPage == null) break;
    page = data.nextPage;
  }
  return null;
}

function isDuplicateEmailAuthError(message: string | undefined, code?: string): boolean {
  if (code === "email_exists") return true;
  if (!message) return false;
  return /already been registered|already registered|email exists|email.?exists|Database error saving new user/i.test(
    message
  );
}

function mapApproveAuthError(message: string | undefined, code?: string): string {
  if (isDuplicateEmailAuthError(message, code)) {
    return "Ese correo técnico de acceso ya está registrado. Reintenta aprobar; si el error continúa, revisa usuarios huérfanos en Supabase Auth o contacta soporte.";
  }
  if (message && message.length > 0 && message.length < 400) return message;
  return "Error al configurar el usuario de acceso.";
}

async function ensureProfileAndPassword(
  authUserId: string,
  password: string
): Promise<
  | { ok: true; profileId: string; insertedProfile: boolean }
  | { ok: false; error: string }
> {
  const { data: existingProfile } = await adminClient
    .from("profiles")
    .select("id")
    .eq("user_id", authUserId)
    .maybeSingle();

  if (existingProfile) {
    const { error: pwErr } = await adminClient.auth.admin.updateUserById(authUserId, {
      password,
    });
    if (pwErr) return { ok: false, error: mapApproveAuthError(pwErr.message, pwErr.code) };
    return { ok: true, profileId: existingProfile.id, insertedProfile: false };
  }

  const { data: newProfile, error: profileError } = await adminClient
    .from("profiles")
    .insert({ user_id: authUserId, role: "viewer" })
    .select("id")
    .single();

  if (profileError || !newProfile) {
    return { ok: false, error: "No se pudo crear el perfil de acceso." };
  }

  const { error: pwErr } = await adminClient.auth.admin.updateUserById(authUserId, {
    password,
  });
  if (pwErr) {
    await adminClient.from("profiles").delete().eq("id", newProfile.id);
    return { ok: false, error: mapApproveAuthError(pwErr.message, pwErr.code) };
  }

  return { ok: true, profileId: newProfile.id, insertedProfile: true };
}

/** Another guest already linked to this auth user's profile. */
async function guestIdOwningProfile(profileId: string): Promise<string | null> {
  const { data } = await adminClient
    .from("guests")
    .select("id")
    .eq("profile_id", profileId)
    .is("deleted_at", null)
    .maybeSingle();
  return data?.id ?? null;
}

/** If this auth user already has a profile linked to a different guest, reuse is not allowed. */
async function assertAuthUserReusableForApprove(
  authUserId: string,
  guestId: string
): Promise<string | null> {
  const { data: prof } = await adminClient
    .from("profiles")
    .select("id")
    .eq("user_id", authUserId)
    .maybeSingle();
  if (!prof) return null;
  const ownerGuestId = await guestIdOwningProfile(prof.id);
  if (ownerGuestId && ownerGuestId !== guestId) {
    return "Ese correo técnico de acceso ya está asignado a otro invitado. Cambia el nombre del invitado o revisa la lista de invitados aprobados.";
  }
  return null;
}

// ── Actions ───────────────────────────────────────────────────────────────────

export type ApproveResult =
  | { success: true; username: string; password: string; guestId: string }
  | { error: string };

export async function approveGuestAction(guestId: string): Promise<ApproveResult> {
  const actor = await requireAdmin();

  const { data: guest, error: guestErr } = await adminClient
    .from("guests")
    .select("id, name, username, technical_email, profile_id, approval_status")
    .eq("id", guestId)
    .single();

  if (guestErr || !guest) return { error: "Invitado no encontrado." };
  if (guest.approval_status === "approved")
    return { error: "El invitado ya está aprobado." };

  const base = generateBaseUsername(guest.name);
  const username = await getUniqueUsernameForGuest(base, guestId);
  const password = generateGuestPassword(guest.name);
  const technicalEmail = `${username}@guest.local`;

  const needsNewAuth =
    guest.profile_id == null ||
    guest.profile_id === "00000000-0000-0000-0000-000000000000";

  let profileId = guest.profile_id;

  if (needsNewAuth) {
    const preExisting = await findAuthUserByEmail(technicalEmail);

    let authUserId: string;
    let authCreatedThisRequest = false;

    if (preExisting) {
      const conflict = await assertAuthUserReusableForApprove(preExisting.id, guestId);
      if (conflict) return { error: conflict };
      authUserId = preExisting.id;
    } else {
      const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
        email: technicalEmail,
        password,
        email_confirm: true,
      });

      if (!authError && authData.user) {
        authUserId = authData.user.id;
        authCreatedThisRequest = true;
      } else if (isDuplicateEmailAuthError(authError?.message, authError?.code)) {
        const dupUser = await findAuthUserByEmail(technicalEmail);
        if (!dupUser) {
          return { error: mapApproveAuthError(authError?.message, authError?.code) };
        }
        const conflict = await assertAuthUserReusableForApprove(dupUser.id, guestId);
        if (conflict) return { error: conflict };
        authUserId = dupUser.id;
      } else {
        return { error: mapApproveAuthError(authError?.message, authError?.code) };
      }
    }

    const ensured = await ensureProfileAndPassword(authUserId, password);

    if (!ensured.ok) {
      if (authCreatedThisRequest) {
        await adminClient.auth.admin.deleteUser(authUserId);
      }
      return { error: ensured.error };
    }

    profileId = ensured.profileId;

    const { error: updateError } = await adminClient
      .from("guests")
      .update({
        username,
        technical_email: technicalEmail,
        profile_id: profileId,
        approval_status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: actor.id,
        credentials_generated_at: new Date().toISOString(),
        active: true,
      })
      .eq("id", guestId);

    if (updateError) {
      if (authCreatedThisRequest) {
        await adminClient.from("profiles").delete().eq("id", profileId);
        await adminClient.auth.admin.deleteUser(authUserId);
      } else if (ensured.insertedProfile) {
        await adminClient.from("profiles").delete().eq("id", profileId);
      }
      return { error: updateError.message };
    }
  } else if (guest.technical_email) {
    const { data: profileRow } = await adminClient
      .from("profiles")
      .select("user_id")
      .eq("id", guest.profile_id)
      .single();

    if (profileRow) {
      await adminClient.auth.admin.updateUserById(profileRow.user_id, {
        password,
      });
    }

    const { error: updateError } = await adminClient
      .from("guests")
      .update({
        username,
        technical_email: technicalEmail,
        profile_id: profileId,
        approval_status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: actor.id,
        credentials_generated_at: new Date().toISOString(),
        active: true,
      })
      .eq("id", guestId);

    if (updateError) return { error: updateError.message };
  } else {
    const { error: updateError } = await adminClient
      .from("guests")
      .update({
        username,
        technical_email: technicalEmail,
        profile_id: profileId,
        approval_status: "approved",
        approved_at: new Date().toISOString(),
        approved_by: actor.id,
        credentials_generated_at: new Date().toISOString(),
        active: true,
      })
      .eq("id", guestId);

    if (updateError) return { error: updateError.message };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "approve_guest",
    entity: "guests",
    entityId: guestId,
    metadata: { username, name: guest.name },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  return { success: true, username, password, guestId };
}

export async function rejectGuestAction(
  guestId: string
): Promise<{ success: true } | { error: string }> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("guests")
    .update({ approval_status: "rejected", active: false })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "reject_guest",
    entity: "guests",
    entityId: guestId,
  });

  revalidatePath("/admin/guests");
  return { success: true };
}

export async function bulkApproveAction(guestIds: string[]): Promise<{
  results: ApproveResult[];
  approved: number;
  failed: number;
}> {
  const results: ApproveResult[] = [];
  for (const id of guestIds) {
    const result = await approveGuestAction(id);
    results.push(result);
  }
  return {
    results,
    approved: results.filter((r) => "success" in r).length,
    failed: results.filter((r) => "error" in r).length,
  };
}

export async function bulkRejectAction(
  guestIds: string[]
): Promise<{ rejected: number; failed: number }> {
  let rejected = 0;
  let failed = 0;
  for (const id of guestIds) {
    const res = await rejectGuestAction(id);
    if ("success" in res) rejected++;
    else failed++;
  }
  return { rejected, failed };
}

export async function approveAllPendingForEventAction(eventSlug: string): Promise<
  | { success: true; approved: number; failed: number; total: number }
  | { error: string }
> {
  const actor = await requireAdmin();

  const { getPendingApprovalIdsForEvent } = await import("@/modules/admin/queries/event-comms");
  const guestIds = await getPendingApprovalIdsForEvent(eventSlug);

  if (guestIds.length === 0) {
    return { success: true, approved: 0, failed: 0, total: 0 };
  }

  const result = await bulkApproveAction(guestIds);

  await writeAuditLog({
    actorId: actor.id,
    action: "bulk_approve_event_pending",
    entity: "wedding_events",
    entityId: eventSlug,
    metadata: { approved: result.approved, failed: result.failed, total: guestIds.length },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/wedding/${eventSlug}/comunicaciones`);
  return {
    success: true,
    approved: result.approved,
    failed: result.failed,
    total: guestIds.length,
  };
}
