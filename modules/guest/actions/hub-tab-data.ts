"use server";

import { requireViewerOrAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { getBingoData, type GuestHubBingo } from "@/modules/bingo/queries/bingo";
import {
  fetchGuestHubGallery,
  type GuestHubGallery,
} from "@/modules/guest/queries/guest-hub";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { PARTY_MODE_SETTING_KEY } from "@/lib/party-mode/server";
import type { InvitationTypeSlug } from "@/types/database";

async function resolveGuestContext() {
  const user = await requireViewerOrAdmin();

  const { data: guestRow } = await adminClient
    .from("guests")
    .select("id, name, invitation_types(slug)")
    .eq("profile_id", user.profileId)
    .eq("active", true)
    .is("deleted_at", null)
    .maybeSingle();

  const row = guestRow as {
    id?: string;
    name?: string;
    invitation_types?: { slug?: string } | null;
  } | null;

  if (!row?.id) {
    throw new Error("Invitado no encontrado");
  }

  const rawSlug = row.invitation_types?.slug;
  const inviteTypeSlug: InvitationTypeSlug =
    rawSlug === "invitation_type_b" ? "invitation_type_b" : "invitation_type_a";

  return {
    guestId: row.id,
    guestName: row.name?.trim() || "Invitado",
    inviteTypeSlug,
  };
}

/**
 * El id de evento llega del cliente. Sin esta comprobación, un invitado solo de
 * civil podía pedir la galería (o el bingo) de la religiosa pasando otro id.
 *
 * El conjunto permitido replica exactamente el de `resolveGuestHubEvents`, que
 * es quien decide qué pestañas ve el invitado:
 *   - eventos con `invited = true`;
 *   - si no tiene ninguno, el evento primario (la pestaña de reserva que pinta
 *     el hub cuando el multi-evento está apagado o el invitado no tiene filas).
 * Si no tiene ninguna fila de participación (datos previos al multi-evento) no
 * bloqueamos: ahí no hay nada que aislar.
 */
async function assertGuestInvitedToEvent(guestId: string, weddingEventId: string) {
  if (!weddingEventId) {
    throw new Error("Evento no válido");
  }

  const { data: rows, error } = await adminClient
    .from("guest_event_participation")
    .select("wedding_event_id, invited")
    .eq("guest_id", guestId);

  if (error) throw error;
  if (!rows || rows.length === 0) return;

  const allowed = new Set(
    rows.filter((r) => r.invited === true).map((r) => r.wedding_event_id)
  );

  if (allowed.size === 0) {
    const primary = await getPrimaryEvent();
    if (primary?.id) allowed.add(primary.id);
  }

  if (!allowed.has(weddingEventId)) {
    throw new Error("No tienes acceso a este evento");
  }
}

export async function fetchHubGalleryTab(
  weddingEventId: string,
  eventName: string
): Promise<GuestHubGallery> {
  const { guestId, guestName, inviteTypeSlug } = await resolveGuestContext();
  // La comprobación de acceso y la carga de la galería son independientes: en
  // serie sumaban un round-trip a Supabase que se nota al abrir la pestaña. Si
  // la comprobación falla, Promise.all rechaza y no se devuelve nada.
  const [, galleryData] = await Promise.all([
    assertGuestInvitedToEvent(guestId, weddingEventId),
    fetchGuestHubGallery(inviteTypeSlug, weddingEventId, eventName),
  ]);
  return {
    ...galleryData,
    inviteType: inviteTypeSlug === "invitation_type_b" ? "b" : "a",
    uploaderName: guestName,
  };
}

/**
 * Estado del Party Mode para el sondeo del hub.
 *
 * `isPartyMode` llega como prop renderizada en servidor, así que un invitado
 * con el hub ya abierto no se enteraba de que los novios pulsaron el botón
 * hasta recargar. Una sola lectura indexada de site_settings; el hub la sondea
 * y solo refresca cuando el valor cambia de verdad.
 */
export async function fetchPartyModeState(): Promise<{ enabled: boolean }> {
  await requireViewerOrAdmin();
  const { data } = await adminClient
    .from("site_settings")
    .select("value")
    .eq("key", PARTY_MODE_SETTING_KEY)
    .maybeSingle();
  return { enabled: data?.value === "true" };
}

export async function fetchHubBingoTab(weddingEventId: string): Promise<GuestHubBingo> {
  const { guestId, inviteTypeSlug } = await resolveGuestContext();
  const [, bingo] = await Promise.all([
    assertGuestInvitedToEvent(guestId, weddingEventId),
    getBingoData(guestId, weddingEventId, inviteTypeSlug),
  ]);
  return bingo;
}
