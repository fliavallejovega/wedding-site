import "server-only";

import { cache } from "react";
import { adminClient } from "@/lib/supabase/admin";
import { isMissingColumnError } from "@/modules/admin/queries/list-guests";

export const getProfileIdForAuthUser = cache(async function getProfileIdForAuthUser(
  userId: string
): Promise<string | null> {
  const { data } = await adminClient
    .from("profiles")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.id ?? null;
});

const EXTENDED_GUEST_COLUMNS = ["is_vegetarian", "family_group_id", "is_family_primary"] as const;

/** Columns needed by session, invitation, and bingo auth paths (single fetch per request). */
const AUTH_GUEST_SELECT =
  "id, name, invitation_type_id, invitation_status, number_of_attendees, vegetarian_attendees, is_vegetarian, max_attendees, confirmed_at, declined_at, confirmation_notes, reception_rsvp_status, reception_attendees, reception_confirmed_at, reception_declined_at, family_group_id, is_family_primary";

function stripExtendedGuestColumns(select: string): string {
  let result = select;
  for (const col of EXTENDED_GUEST_COLUMNS) {
    result = result.replace(new RegExp(`,?\\s*${col}\\b`, "g"), "");
  }
  return result.replace(/^,\s*/, "").replace(/,\s*$/, "");
}

async function loadGuestRowUncached(
  profileId: string,
  select: string
): Promise<Record<string, unknown> | null> {
  const load = (sel: string) =>
    adminClient
      .from("guests")
      .select(sel)
      .eq("profile_id", profileId)
      .eq("active", true)
      .is("deleted_at", null)
      .maybeSingle();

  const full = await load(select);
  if (!full.error && full.data) {
    return full.data as unknown as Record<string, unknown>;
  }

  const baseSelect = stripExtendedGuestColumns(select);
  if (full.error && isMissingColumnError(full.error.message) && baseSelect !== select) {
    const base = await load(baseSelect);
    if (base.data) {
      const defaults: Record<string, unknown> = {};
      for (const col of EXTENDED_GUEST_COLUMNS) {
        if (select.includes(col)) {
          defaults[col] = col === "is_family_primary" ? false : null;
        }
      }
      return { ...(base.data as unknown as Record<string, unknown>), ...defaults };
    }
  }

  return null;
}

const loadAuthGuestRowCached = cache(async function loadAuthGuestRowCached(
  userId: string
): Promise<Record<string, unknown> | null> {
  const profileId = await getProfileIdForAuthUser(userId);
  if (!profileId) return null;
  return loadGuestRowUncached(profileId, AUTH_GUEST_SELECT);
});

/**
 * Loads the active guest row for an authenticated user (server-only).
 * Uses service role to avoid RLS recursion on family-group policies (035/036).
 * Deduped per request via react.cache (session + invitation share one fetch).
 */
export async function loadGuestRowForAuthUser(
  userId: string,
  _select: string
): Promise<Record<string, unknown> | null> {
  return loadAuthGuestRowCached(userId);
}
