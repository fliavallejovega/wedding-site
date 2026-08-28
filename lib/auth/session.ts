import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadGuestRowForAuthUser } from "@/lib/auth/guest-for-user";
import { normalizeUserRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database";

export interface UserProfile {
  /** auth.users.id */
  id: string;
  email: string;
  role: UserRole;
  /** profiles.id */
  profileId: string;
  /** guests.invitation_type_id — null if no guest record assigned yet */
  invitationTypeId: string | null;
}

/**
 * Returns the current authenticated user with their profile and guest data,
 * or null if unauthenticated / no profile found.
 *
 * Server-only. Never call from Client Components.
 */
export const getCurrentUserProfile = cache(async function getCurrentUserProfile(): Promise<UserProfile | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("user_id", user.id)
    .single();

  if (!profile) return null;

  const invitationTypeId =
    ((await loadGuestRowForAuthUser(user.id, "invitation_type_id"))?.invitation_type_id as
      | string
      | null
      | undefined) ?? null;

  return {
    id: user.id,
    email: user.email ?? "",
    role: normalizeUserRole(profile.role),
    profileId: profile.id,
    invitationTypeId,
  };
});

/**
 * Returns the current user if they are an admin.
 * Redirects to /forbidden if authenticated but not admin.
 * Redirects to /login if unauthenticated.
 *
 * Server-only. Use in Server Components and Server Actions.
 */
export async function requireAdmin(): Promise<UserProfile> {
  const userProfile = await getCurrentUserProfile();

  if (!userProfile) redirect("/login");
  if (userProfile.role !== "admin") redirect("/forbidden");

  return userProfile;
}

/**
 * Returns the current user if they are a viewer or admin.
 * Redirects to /login if unauthenticated.
 * Redirects to /forbidden if authenticated with an unexpected role.
 *
 * Server-only. Use in Server Components and Server Actions.
 */
export async function requireViewerOrAdmin(): Promise<UserProfile> {
  const userProfile = await getCurrentUserProfile();

  if (!userProfile) redirect("/login");
  if (userProfile.role !== "viewer" && userProfile.role !== "admin") {
    redirect("/forbidden");
  }

  return userProfile;
}
