import "server-only";

import { adminClient } from "@/lib/supabase/admin";
import { getWasenderSessions } from "@/lib/wasender/sessions";
import type { WasenderSession } from "@/lib/wasender/types";
import { phonesMatch } from "@/lib/wasender/phone";

type SessionRow = {
  id: string;
  external_session_id: number;
  name: string;
  phone_number: string | null;
  status: string;
  is_default: boolean;
  created_at: string;
};

async function insertRemoteSession(
  remote: WasenderSession,
  createdBy?: string
): Promise<SessionRow | null> {
  const { data: inserted, error } = await adminClient
    .from("whatsapp_sessions_config")
    .insert({
      external_session_id: remote.id,
      name: remote.name,
      phone_number: remote.phone_number,
      api_key: remote.api_key,
      status: remote.status,
      created_by: createdBy ?? null,
    })
    .select(
      "id, external_session_id, name, phone_number, status, is_default, created_at"
    )
    .single();

  if (error || !inserted) return null;
  return inserted;
}

async function updateRemoteSession(
  rowId: string,
  remote: WasenderSession
): Promise<SessionRow | null> {
  const { data: updated, error } = await adminClient
    .from("whatsapp_sessions_config")
    .update({
      status: remote.status,
      phone_number: remote.phone_number,
      api_key: remote.api_key,
      name: remote.name,
    })
    .eq("id", rowId)
    .select(
      "id, external_session_id, name, phone_number, status, is_default, created_at"
    )
    .single();

  if (error || !updated) return null;
  return updated;
}

/**
 * Sync DB with Wasender: import remote-only sessions, update statuses,
 * remove local rows deleted remotely.
 */
export async function reconcileWhatsAppSessions(
  createdBy?: string
): Promise<SessionRow[]> {
  const { data: remoteSessions, error: remoteError } =
    await getWasenderSessions();

  const { data: dbRows } = await adminClient
    .from("whatsapp_sessions_config")
    .select(
      "id, external_session_id, name, phone_number, status, is_default, created_at"
    )
    .order("created_at", { ascending: false });

  const rows = dbRows ?? [];

  if (remoteError || !remoteSessions) {
    return rows;
  }

  const dbByExternalId = new Map(
    rows.map((row) => [row.external_session_id, row])
  );
  const remoteIds = new Set(remoteSessions.map((s) => s.id));
  const reconciled: SessionRow[] = [];

  for (const remote of remoteSessions) {
    const existing = dbByExternalId.get(remote.id);
    if (existing) {
      const updated = await updateRemoteSession(existing.id, remote);
      reconciled.push(updated ?? { ...existing, status: remote.status });
    } else {
      const imported = await insertRemoteSession(remote, createdBy);
      if (imported) reconciled.push(imported);
    }
  }

  for (const row of rows) {
    if (!remoteIds.has(row.external_session_id)) {
      await adminClient
        .from("whatsapp_sessions_config")
        .delete()
        .eq("id", row.id);
    }
  }

  if (reconciled.length > 0) {
    const { count } = await adminClient
      .from("whatsapp_sessions_config")
      .select("id", { count: "exact", head: true })
      .eq("is_default", true);

    if (count === 0) {
      const newest = reconciled[0];
      if (newest) {
        await adminClient
          .from("whatsapp_sessions_config")
          .update({ is_default: true })
          .eq("id", newest.id);
        newest.is_default = true;
      }
    }
  }

  return reconciled.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

/** @deprecated Use reconcileWhatsAppSessions */
export async function syncWhatsAppSessionsFromWasender() {
  return reconcileWhatsAppSessions();
}

export async function importRemoteSessionByPhone(
  phone: string,
  preferredName: string,
  actorId: string
): Promise<SessionRow | null> {
  const { data: remotes } = await getWasenderSessions();
  if (!remotes?.length) return null;

  const remote = remotes.find((s) => phonesMatch(s.phone_number, phone));
  if (!remote) return null;

  const { data: existing } = await adminClient
    .from("whatsapp_sessions_config")
    .select(
      "id, external_session_id, name, phone_number, status, is_default, created_at"
    )
    .eq("external_session_id", remote.id)
    .maybeSingle();

  if (existing) return existing;

  const imported = await insertRemoteSession(
    { ...remote, name: preferredName || remote.name },
    actorId
  );

  if (imported) {
    const { count } = await adminClient
      .from("whatsapp_sessions_config")
      .select("id", { count: "exact", head: true });

    if (count === 1) {
      await adminClient
        .from("whatsapp_sessions_config")
        .update({ is_default: true })
        .eq("id", imported.id);
      imported.is_default = true;
    }
  }

  return imported;
}
