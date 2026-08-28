import "server-only";

import { adminClient } from "@/lib/supabase/admin";

/** Columns available after migration 034 (vegetarian_attendees). */
const GUEST_LIST_SELECT_BASE =
  "id, name, email, phone, side, active, approval_status, invitation_status, invitation_type_id, username, credentials_generated_at, invitation_sent_at, invitation_email_delivered_at, invitation_email_opened_at, whatsapp_sent_at, created_at, family_group, number_of_attendees, vegetarian_attendees, max_attendees, confirmed_at, declined_at";

const GUEST_LIST_SELECT_EXTENDED =
  `${GUEST_LIST_SELECT_BASE}, family_group_id, is_family_primary, is_vegetarian, confirmation_notes, attends_party`;

const GUEST_LIST_SELECT_DASHBOARD = `${GUEST_LIST_SELECT_EXTENDED}, invitation_types(name)`;

const GUEST_LIST_SELECT_RSVP = `${GUEST_LIST_SELECT_EXTENDED}, confirmation_notes, invitation_types(slug, name)`;

export type AdminGuestListRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  side: string | null;
  active: boolean;
  approval_status: string;
  invitation_status: string;
  invitation_type_id: string | null;
  username: string | null;
  credentials_generated_at: string | null;
  invitation_sent_at: string | null;
  invitation_email_delivered_at: string | null;
  invitation_email_opened_at: string | null;
  whatsapp_sent_at: string | null;
  created_at: string;
  family_group: string | null;
  family_group_id: string | null;
  is_family_primary: boolean;
  is_vegetarian: boolean | null;
  number_of_attendees: number;
  vegetarian_attendees: number;
  max_attendees: number;
  confirmed_at: string | null;
  declined_at: string | null;
  confirmation_notes?: string | null;
  attends_party?: boolean | null;
  invitation_types?: { name: string; slug?: string } | null;
};

export function isMissingColumnError(message: string | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("column") &&
    (lower.includes("does not exist") || lower.includes("could not find"))
  );
}

function normalizeRow(raw: Record<string, unknown>): AdminGuestListRow {
  return {
    id: String(raw.id),
    name: String(raw.name ?? ""),
    email: (raw.email as string | null) ?? null,
    phone: (raw.phone as string | null) ?? null,
    side: (raw.side as string | null) ?? null,
    active: Boolean(raw.active ?? true),
    approval_status: String(raw.approval_status ?? "pending"),
    invitation_status: String(raw.invitation_status ?? "pending"),
    invitation_type_id: (raw.invitation_type_id as string | null) ?? null,
    username: (raw.username as string | null) ?? null,
    credentials_generated_at: (raw.credentials_generated_at as string | null) ?? null,
    invitation_sent_at: (raw.invitation_sent_at as string | null) ?? null,
    invitation_email_delivered_at: (raw.invitation_email_delivered_at as string | null) ?? null,
    invitation_email_opened_at: (raw.invitation_email_opened_at as string | null) ?? null,
    whatsapp_sent_at: (raw.whatsapp_sent_at as string | null) ?? null,
    created_at: String(raw.created_at ?? ""),
    family_group: (raw.family_group as string | null) ?? null,
    family_group_id: (raw.family_group_id as string | null) ?? null,
    is_family_primary: Boolean(raw.is_family_primary ?? false),
    is_vegetarian: (raw.is_vegetarian as boolean | null) ?? null,
    number_of_attendees: Number(raw.number_of_attendees ?? 0),
    vegetarian_attendees: Number(raw.vegetarian_attendees ?? 0),
    max_attendees: Number(raw.max_attendees ?? 1),
    confirmed_at: (raw.confirmed_at as string | null) ?? null,
    declined_at: (raw.declined_at as string | null) ?? null,
    invitation_types: (raw.invitation_types as { name: string; slug?: string } | null) ?? null,
    confirmation_notes: (raw.confirmation_notes as string | null) ?? null,
    attends_party: (raw.attends_party as boolean | null) ?? null,
  };
}

export type FetchAdminGuestsResult = {
  guests: AdminGuestListRow[];
  error: string | null;
  /** True when 035/036 are not applied yet — list still works with defaults. */
  pendingFamilyMigrations: boolean;
};

/**
 * Loads all non-deleted guests for admin UI.
 * Never silently returns an empty list on schema mismatch: falls back to base
 * columns if family-group migrations are not applied yet.
 */
export async function fetchAdminGuests(): Promise<FetchAdminGuestsResult> {
  return fetchAdminGuestsWithSelect(GUEST_LIST_SELECT_EXTENDED);
}

export async function fetchAdminGuestsForDashboard(): Promise<FetchAdminGuestsResult> {
  return fetchAdminGuestsWithSelect(GUEST_LIST_SELECT_DASHBOARD, "name");
}

export async function fetchAdminGuestsForRsvp(): Promise<FetchAdminGuestsResult> {
  return fetchAdminGuestsWithSelect(GUEST_LIST_SELECT_RSVP, "created_at");
}

async function fetchAdminGuestsWithSelect(
  select: string,
  orderBy: "created_at" | "name" = "created_at"
): Promise<FetchAdminGuestsResult> {
  const order =
    orderBy === "name"
      ? { column: "name" as const, ascending: true as const }
      : { column: "created_at" as const, ascending: false as const };

  const full = await adminClient
    .from("guests")
    .select(select)
    .is("deleted_at", null)
    .order(order.column, { ascending: order.ascending });

  if (!full.error && full.data) {
    return {
      guests: full.data.map((row) => normalizeRow(row as unknown as Record<string, unknown>)),
      error: null,
      pendingFamilyMigrations: false,
    };
  }

  if (!isMissingColumnError(full.error?.message)) {
    return {
      guests: [],
      error: full.error?.message ?? "No se pudieron cargar los invitados.",
      pendingFamilyMigrations: false,
    };
  }

  const dashboardJoin = select.includes("invitation_types");
  const rsvpJoin = select.includes("confirmation_notes");
  const baseSelect = rsvpJoin
    ? `${GUEST_LIST_SELECT_BASE}, confirmation_notes, invitation_types(slug, name)`
    : dashboardJoin
      ? `${GUEST_LIST_SELECT_BASE}, invitation_types(name)`
      : GUEST_LIST_SELECT_BASE;

  const base = await adminClient
    .from("guests")
    .select(baseSelect)
    .is("deleted_at", null)
    .order(order.column, { ascending: order.ascending });

  if (base.error || !base.data) {
    return {
      guests: [],
      error: base.error?.message ?? full.error?.message ?? "No se pudieron cargar los invitados.",
      pendingFamilyMigrations: false,
    };
  }

  return {
    guests: base.data.map((row) => normalizeRow(row as unknown as Record<string, unknown>)),
    error: null,
    pendingFamilyMigrations: true,
  };
}
