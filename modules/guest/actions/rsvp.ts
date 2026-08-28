"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewerOrAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { syncGuestLegacyToPrimaryParticipation } from "@/lib/wedding-events/sync-primary-rsvp";
import {
  countVegetariansFromMealChoices,
  deleteGuestMealChoices,
  upsertGuestMealChoices,
} from "@/lib/guest/meal-choices";
import { parseMealChoicesJson, validateMealChoicesForAttendees } from "@/lib/menu/validations";

export type RsvpActionResult = { error: string } | { success: true };

const rsvpSchema = z.object({
  invitation_status: z.enum(["confirmed", "declined"]),
  number_of_attendees: z.coerce.number().int().min(0),
  vegetarian_attendees: z.coerce.number().int().min(0).optional(),
  confirmation_notes: z.string().max(500).optional(),
  wedding_event_id: z.string().uuid().optional(),
  attends_party: z.enum(["yes", "no"]).optional(),
});

function resolveAttendsParty(raw: "yes" | "no" | undefined): boolean | null {
  if (raw === "yes") return true;
  if (raw === "no") return false;
  return null;
}

function resolveVegetarianAttendees(
  invitation_status: "confirmed" | "declined",
  number_of_attendees: number,
  raw: number | undefined
): { value: number } | { error: string } {
  if (invitation_status === "declined") return { value: 0 };
  const vegetarian = raw ?? 0;
  if (vegetarian > number_of_attendees) {
    return { error: "Los vegetarianos no pueden superar el número de asistentes." };
  }
  return { value: vegetarian };
}

async function getGuestForUser(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", userId)
    .single();

  if (!profile) return null;

  const { data: guest } = await supabase
    .from("guests")
    .select("id, max_attendees")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .is("deleted_at", null)
    .single();

  return guest;
}

export async function submitEventRsvpAction(formData: FormData): Promise<RsvpActionResult> {
  const user = await requireViewerOrAdmin();
  const supabase = await createClient();
  const guest = await getGuestForUser(supabase, user.id);
  if (!guest) return { error: "Invitación no encontrada." };

  const parsed = rsvpSchema.safeParse({
    invitation_status: formData.get("invitation_status"),
    number_of_attendees: formData.get("number_of_attendees"),
    vegetarian_attendees: formData.get("vegetarian_attendees") ?? undefined,
    confirmation_notes: formData.get("confirmation_notes") || undefined,
    wedding_event_id: formData.get("wedding_event_id") || undefined,
    attends_party: formData.get("attends_party") || undefined,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const {
    invitation_status,
    number_of_attendees,
    vegetarian_attendees: rawVegetarian,
    confirmation_notes,
    wedding_event_id,
    attends_party,
  } = parsed.data;

  if (!wedding_event_id) {
    return submitRsvpAction(formData);
  }

  const primary = await getPrimaryEvent();
  const isPrimaryEvent = primary?.id === wedding_event_id;
  const menuEnabled = formData.get("menu_enabled") !== "false";
  const attendsPartyUpdate = isPrimaryEvent
    ? { attends_party: resolveAttendsParty(attends_party) }
    : {};

  let vegetarian_attendees = 0;
  if (invitation_status === "confirmed" && isPrimaryEvent && menuEnabled) {
    let mealRaw: unknown = [];
    try {
      mealRaw = JSON.parse(String(formData.get("meal_choices") ?? "[]"));
    } catch {
      return { error: "Datos del menú inválidos." };
    }
    const mealParsed = parseMealChoicesJson(mealRaw);
    if ("error" in mealParsed) return { error: mealParsed.error };
    const mealValidation = validateMealChoicesForAttendees(mealParsed, number_of_attendees);
    if ("error" in mealValidation) return { error: mealValidation.error };
    vegetarian_attendees = countVegetariansFromMealChoices(mealParsed);
  } else {
    const vegetarianResult = resolveVegetarianAttendees(
      invitation_status,
      number_of_attendees,
      rawVegetarian
    );
    if ("error" in vegetarianResult) return { error: vegetarianResult.error };
    vegetarian_attendees = vegetarianResult.value;
  }
  const is_vegetarian =
    invitation_status === "declined"
      ? null
      : invitation_status === "confirmed"
        ? vegetarian_attendees > 0
        : null;

  const { data: part } = await supabase
    .from("guest_event_participation")
    .select("id, max_attendees, invited")
    .eq("guest_id", guest.id)
    .eq("wedding_event_id", wedding_event_id)
    .maybeSingle();

  if (!part?.invited) return { error: "No estás invitado a este evento." };

  const maxAllowed = part.max_attendees ?? guest.max_attendees;
  if (number_of_attendees > maxAllowed) {
    return {
      error: `Máximo ${maxAllowed} asistente${maxAllowed !== 1 ? "s" : ""} permitido${maxAllowed !== 1 ? "s" : ""}.`,
    };
  }

  const now = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("guest_event_participation")
    .update({
      rsvp_status: invitation_status,
      number_of_attendees,
      vegetarian_attendees,
      is_vegetarian,
      ...attendsPartyUpdate,
      confirmation_notes: confirmation_notes ?? null,
      confirmed_at: invitation_status === "confirmed" ? now : null,
      declined_at: invitation_status === "declined" ? now : null,
    })
    .eq("guest_id", guest.id)
    .eq("wedding_event_id", wedding_event_id);

  if (updateError) return { error: "Error al guardar. Intenta de nuevo." };

  if (isMultiEventWeddingEnabled()) {
    if (primary?.id === wedding_event_id) {
      await supabase
        .from("guests")
        .update({
          invitation_status,
          number_of_attendees,
          vegetarian_attendees,
          is_vegetarian,
          ...attendsPartyUpdate,
          confirmation_notes: confirmation_notes ?? null,
          confirmed_at: invitation_status === "confirmed" ? now : null,
          declined_at: invitation_status === "declined" ? now : null,
        })
        .eq("id", guest.id);

      if (invitation_status === "declined") {
        await deleteGuestMealChoices(supabase, guest.id, wedding_event_id);
      } else if (menuEnabled) {
        let mealRaw: unknown = [];
        try {
          mealRaw = JSON.parse(String(formData.get("meal_choices") ?? "[]"));
        } catch {
          return { error: "Datos del menú inválidos." };
        }
        const mealParsed = parseMealChoicesJson(mealRaw);
        if ("error" in mealParsed) return { error: mealParsed.error };
        const mealResult = await upsertGuestMealChoices(
          supabase,
          guest.id,
          mealParsed,
          wedding_event_id
        );
        if ("error" in mealResult) return { error: mealResult.error };
      } else {
        await deleteGuestMealChoices(supabase, guest.id, wedding_event_id);
      }
    }
  }

  await writeAuditLog({
    actorId: user.id,
    action: invitation_status === "confirmed" ? "rsvp_confirmed" : "rsvp_declined",
    entity: "guest_event_participation",
    entityId: part.id,
    metadata: { wedding_event_id, number_of_attendees, vegetarian_attendees, confirmation_notes },
  });

  // Per-event tracking (gap #8): record the discrete RSVP submission. Best-effort.
  await supabase.from("event_analytics").insert({
    wedding_event_id,
    guest_id: guest.id,
    kind: "rsvp_sent",
    metadata: { invitation_status },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/guests");
  revalidatePath("/admin/mensajes");
  revalidatePath("/admin/wedding", "layout");
  return { success: true };
}

export async function submitRsvpAction(
  formData: FormData
): Promise<RsvpActionResult> {
  const user = await requireViewerOrAdmin();
  const supabase = await createClient();

  const guest = await getGuestForUser(supabase, user.id);
  if (!guest) return { error: "Invitación no encontrada." };

  const eventId = formData.get("wedding_event_id");
  if (isMultiEventWeddingEnabled() && eventId && typeof eventId === "string") {
    return submitEventRsvpAction(formData);
  }

  const parsed = rsvpSchema.safeParse({
    invitation_status: formData.get("invitation_status"),
    number_of_attendees: formData.get("number_of_attendees"),
    vegetarian_attendees: formData.get("vegetarian_attendees") ?? undefined,
    confirmation_notes: formData.get("confirmation_notes") || undefined,
    attends_party: formData.get("attends_party") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const {
    invitation_status,
    number_of_attendees,
    vegetarian_attendees: rawVegetarian,
    confirmation_notes,
    attends_party,
  } = parsed.data;
  const attends_party_value = resolveAttendsParty(attends_party);

  if (number_of_attendees > guest.max_attendees) {
    return {
      error: `Máximo ${guest.max_attendees} asistente${guest.max_attendees !== 1 ? "s" : ""} permitido${guest.max_attendees !== 1 ? "s" : ""}.`,
    };
  }

  const menuEnabled = formData.get("menu_enabled") !== "false";

  let vegetarian_attendees = 0;
  if (invitation_status === "confirmed" && menuEnabled) {
    let mealRaw: unknown = [];
    try {
      mealRaw = JSON.parse(String(formData.get("meal_choices") ?? "[]"));
    } catch {
      return { error: "Datos del menú inválidos." };
    }
    const mealParsed = parseMealChoicesJson(mealRaw);
    if ("error" in mealParsed) return { error: mealParsed.error };
    const mealValidation = validateMealChoicesForAttendees(mealParsed, number_of_attendees);
    if ("error" in mealValidation) return { error: mealValidation.error };
    vegetarian_attendees = countVegetariansFromMealChoices(mealParsed);
  } else if (invitation_status !== "confirmed") {
    const vegetarianResult = resolveVegetarianAttendees(
      invitation_status,
      number_of_attendees,
      rawVegetarian
    );
    if ("error" in vegetarianResult) return { error: vegetarianResult.error };
    vegetarian_attendees = vegetarianResult.value;
  }

  const is_vegetarian =
    invitation_status === "declined"
      ? null
      : invitation_status === "confirmed"
        ? vegetarian_attendees > 0
        : null;

  const now = new Date().toISOString();

  // Las elecciones de menú de la ruta legacy pertenecen al evento primario.
  const primaryEventForMeals = await getPrimaryEvent();
  const mealEventId = primaryEventForMeals?.id ?? null;

  const { error: updateError } = await supabase
    .from("guests")
    .update({
      invitation_status,
      number_of_attendees,
      vegetarian_attendees,
      is_vegetarian,
      attends_party: attends_party_value,
      confirmation_notes: confirmation_notes ?? null,
      confirmed_at: invitation_status === "confirmed" ? now : null,
      declined_at: invitation_status === "declined" ? now : null,
    })
    .eq("id", guest.id);

  if (updateError) return { error: "Error al guardar. Intenta de nuevo." };

  if (invitation_status === "declined") {
    await deleteGuestMealChoices(supabase, guest.id, mealEventId ?? undefined);
  } else if (menuEnabled && mealEventId) {
    let mealRaw: unknown = [];
    try {
      mealRaw = JSON.parse(String(formData.get("meal_choices") ?? "[]"));
    } catch {
      return { error: "Datos del menú inválidos." };
    }
    const mealParsed = parseMealChoicesJson(mealRaw);
    if ("error" in mealParsed) return { error: mealParsed.error };
    const mealResult = await upsertGuestMealChoices(supabase, guest.id, mealParsed, mealEventId);
    if ("error" in mealResult) return { error: mealResult.error };
  } else {
    await deleteGuestMealChoices(supabase, guest.id, mealEventId ?? undefined);
  }

  const syncResult = await syncGuestLegacyToPrimaryParticipation(supabase, guest.id, {
    invitation_status,
    number_of_attendees,
    vegetarian_attendees,
    is_vegetarian,
    attends_party: attends_party_value,
    confirmation_notes: confirmation_notes ?? null,
    confirmed_at: invitation_status === "confirmed" ? now : null,
    declined_at: invitation_status === "declined" ? now : null,
    max_attendees: guest.max_attendees,
  });
  if ("error" in syncResult) return { error: syncResult.error };

  await writeAuditLog({
    actorId: user.id,
    action:
      invitation_status === "confirmed" ? "rsvp_confirmed" : "rsvp_declined",
    entity: "guests",
    entityId: guest.id,
    metadata: { number_of_attendees, vegetarian_attendees, confirmation_notes },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/guests");
  revalidatePath("/admin/mensajes");
  revalidatePath("/admin/wedding", "layout");
  return { success: true };
}

// ── Attends-party toggle (bloque "Fiesta" del venue, independiente del RSVP principal) ──

const attendsPartySchema = z.object({
  attends_party: z.enum(["yes", "no"]),
});

export async function submitAttendsPartyAction(formData: FormData): Promise<RsvpActionResult> {
  const parsed = attendsPartySchema.safeParse({
    attends_party: formData.get("attends_party"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const attends_party = resolveAttendsParty(parsed.data.attends_party);

  // getPrimaryEvent no depende del usuario — se dispara en paralelo con la auth/guest lookup.
  const primaryPromise = getPrimaryEvent();

  const user = await requireViewerOrAdmin();
  const supabase = await createClient();
  const guest = await getGuestForUser(supabase, user.id);
  if (!guest) return { error: "Invitación no encontrada." };

  const [{ error: guestUpdateError }, primary] = await Promise.all([
    supabase.from("guests").update({ attends_party }).eq("id", guest.id),
    primaryPromise,
  ]);

  if (guestUpdateError) return { error: "Error al guardar. Intenta de nuevo." };

  if (primary) {
    const { error: partError } = await supabase
      .from("guest_event_participation")
      .update({ attends_party })
      .eq("guest_id", guest.id)
      .eq("wedding_event_id", primary.id);

    if (partError) return { error: "Error al guardar. Intenta de nuevo." };
  }

  // No bloqueante: el audit log no debe afectar la latencia percibida del toggle.
  void writeAuditLog({
    actorId: user.id,
    action: attends_party ? "attends_party_confirmed" : "attends_party_declined",
    entity: "guests",
    entityId: guest.id,
    metadata: { attends_party },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/rsvp");
  if (primary) revalidatePath(`/admin/wedding/${primary.slug}/rsvp`);
  return { success: true };
}

// ── Reception / Party RSVP (Template B only) ─────────────────────────────────

const receptionRsvpSchema = z.object({
  reception_rsvp_status: z.enum(["confirmed", "declined"]),
  reception_attendees: z.coerce.number().int().min(0),
});

export async function submitReceptionRsvpAction(
  formData: FormData
): Promise<RsvpActionResult> {
  const user = await requireViewerOrAdmin();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) return { error: "Perfil no encontrado." };

  const { data: guest } = await supabase
    .from("guests")
    .select("id, max_attendees")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .is("deleted_at", null)
    .single();

  if (!guest) return { error: "Invitación no encontrada." };

  const parsed = receptionRsvpSchema.safeParse({
    reception_rsvp_status: formData.get("reception_rsvp_status"),
    reception_attendees: formData.get("reception_attendees"),
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { reception_rsvp_status, reception_attendees } = parsed.data;

  if (reception_attendees > guest.max_attendees) {
    return { error: `Máximo ${guest.max_attendees} persona${guest.max_attendees !== 1 ? "s" : ""}.` };
  }

  const now = new Date().toISOString();

  const { error: updateError } = await supabase
    .from("guests")
    .update({
      reception_rsvp_status,
      reception_attendees,
      reception_confirmed_at: reception_rsvp_status === "confirmed" ? now : null,
      reception_declined_at: reception_rsvp_status === "declined" ? now : null,
    })
    .eq("id", guest.id);

  if (updateError) return { error: "Error al guardar. Intenta de nuevo." };

  await writeAuditLog({
    actorId: user.id,
    action: reception_rsvp_status === "confirmed" ? "reception_rsvp_confirmed" : "reception_rsvp_declined",
    entity: "guests",
    entityId: guest.id,
    metadata: { reception_attendees },
  });

  revalidatePath("/invite");
  return { success: true };
}
