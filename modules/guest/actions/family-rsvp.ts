"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewerOrAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { syncGuestLegacyToPrimaryParticipation } from "@/lib/wedding-events/sync-primary-rsvp";
import type { InvitationStatus } from "@/types/database";
import {
  deleteGuestMealChoices,
  upsertGuestMealChoices,
} from "@/lib/guest/meal-choices";
import { mealChoiceSchema, guestCourseDietSchema } from "@/lib/menu/validations";
import { deriveIsVegetarianFromMealChoice } from "@/lib/menu/types";
import { isFamilyMemberEligibleForEventRsvp } from "@/lib/family-groups/resolve-family-event-members";
import { getFamilyGroupForGuest } from "@/modules/guest/queries/family-group";

export type FamilyRsvpActionResult = { error: string } | { success: true };

const memberRsvpSchema = z.object({
  guestId: z.string().uuid(),
  invitation_status: z.enum(["confirmed", "declined"]),
  is_vegetarian: z.boolean().nullable(),
  entrada_diet: guestCourseDietSchema.optional(),
  entrada_option: z.coerce.number().int().refine((n) => n === 1 || n === 2).optional(),
  principal_diet: guestCourseDietSchema.optional(),
  principal_option: z.coerce.number().int().refine((n) => n === 1 || n === 2).optional(),
  postre_diet: z.literal("standard").optional(),
  postre_option: z.coerce.number().int().refine((n) => n === 1 || n === 2).optional(),
  wedding_event_id: z.string().uuid().optional(),
});

const familyRsvpSchema = z.object({
  members: z.array(memberRsvpSchema).min(1),
  confirmation_notes: z.string().max(500).optional(),
  wedding_event_id: z.string().uuid().optional(),
});

async function getPrimaryGuestForUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", userId)
    .single();

  if (!profile) return null;

  const { data: guest } = await supabase
    .from("guests")
    .select("id, family_group_id, is_family_primary, name")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .is("deleted_at", null)
    .single();

  if (!guest?.family_group_id || !guest.is_family_primary) return null;
  return guest;
}

async function syncFamilyAggregates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  familyGroupId: string,
  primaryGuestId: string
) {
  const { data: members } = await supabase
    .from("guests")
    .select("invitation_status, is_vegetarian")
    .eq("family_group_id", familyGroupId)
    .eq("active", true)
    .is("deleted_at", null);

  const confirmed = (members ?? []).filter((m) => m.invitation_status === "confirmed");
  const vegetarians = confirmed.filter((m) => m.is_vegetarian === true).length;

  await supabase
    .from("guests")
    .update({
      number_of_attendees: confirmed.length,
      vegetarian_attendees: vegetarians,
      invitation_status: confirmed.length > 0 ? "confirmed" : "pending",
    })
    .eq("id", primaryGuestId);

  if (isMultiEventWeddingEnabled()) {
    const primary = await getPrimaryEvent();
    if (primary) {
      await supabase
        .from("guest_event_participation")
        .update({
          rsvp_status: (confirmed.length > 0 ? "confirmed" : "pending") as InvitationStatus,
          number_of_attendees: confirmed.length,
          vegetarian_attendees: vegetarians,
        })
        .eq("guest_id", primaryGuestId)
        .eq("wedding_event_id", primary.id);
    }
  }
}

export async function submitFamilyEventRsvpAction(
  formData: FormData
): Promise<FamilyRsvpActionResult> {
  const weddingEventId = formData.get("wedding_event_id");
  if (!weddingEventId || typeof weddingEventId !== "string") {
    return { error: "Evento de boda requerido." };
  }
  return submitFamilyRsvpForEvent(formData, weddingEventId);
}

export async function submitFamilyRsvpAction(
  formData: FormData
): Promise<FamilyRsvpActionResult> {
  const weddingEventId = formData.get("wedding_event_id");
  if (typeof weddingEventId === "string" && weddingEventId) {
    return submitFamilyRsvpForEvent(formData, weddingEventId);
  }
  return submitFamilyRsvpLegacy(formData);
}

async function submitFamilyRsvpLegacy(
  formData: FormData
): Promise<FamilyRsvpActionResult> {
  const user = await requireViewerOrAdmin();
  const supabase = await createClient();

  const primary = await getPrimaryGuestForUser(supabase, user.id);
  if (!primary?.family_group_id) {
    return { error: "No tienes permiso para confirmar este grupo familiar." };
  }

  let membersRaw: unknown;
  try {
    membersRaw = JSON.parse(String(formData.get("members") ?? "[]"));
  } catch {
    return { error: "Datos de confirmación inválidos." };
  }

  const parsed = familyRsvpSchema.safeParse({
    members: membersRaw,
    confirmation_notes: formData.get("confirmation_notes") || undefined,
    wedding_event_id: formData.get("wedding_event_id") || undefined,
  });

  if (!parsed.success) {
    return { error: "Datos de confirmación inválidos. Revisa el menú seleccionado." };
  }

  const { members, confirmation_notes, wedding_event_id } = parsed.data;
  const menuEnabled = formData.get("menu_enabled") !== "false";
  const now = new Date().toISOString();

  // El menú se guarda por evento: si la confirmación es de un evento concreto
  // (Civil), las elecciones pertenecen a ese evento; si no, al primario.
  const primaryEventForMeals = await getPrimaryEvent();
  const mealEventId = wedding_event_id ?? primaryEventForMeals?.id ?? null;

  const { data: groupMembers } = await supabase
    .from("guests")
    .select("id, max_attendees")
    .eq("family_group_id", primary.family_group_id)
    .eq("active", true)
    .is("deleted_at", null);

  const allowedIds = new Set((groupMembers ?? []).map((m) => m.id));
  const maxAttendeesByGuestId = Object.fromEntries(
    (groupMembers ?? []).map((m) => [m.id, m.max_attendees])
  );

  for (const m of members) {
    if (!allowedIds.has(m.guestId)) {
      return { error: "Uno de los miembros no pertenece a tu grupo." };
    }
    if (m.invitation_status === "confirmed" && menuEnabled) {
      const mealCheck = mealChoiceSchema.safeParse({
        attendee_slot: 1,
        entrada_diet: m.entrada_diet,
        entrada_option: m.entrada_option,
        principal_diet: m.principal_diet,
        principal_option: m.principal_option,
        postre_diet: m.postre_diet,
        postre_option: m.postre_option,
      });
      if (!mealCheck.success) {
        return { error: "Selecciona el menú completo de cada persona que asiste." };
      }
    }
  }

  for (const m of members) {
    const attendeeCount = m.invitation_status === "confirmed" ? 1 : 0;
    let isVegetarian: boolean | null = null;

    if (m.invitation_status === "confirmed" && m.principal_diet) {
      isVegetarian = deriveIsVegetarianFromMealChoice({ principal_diet: m.principal_diet });
    }

    const { error: guestError } = await supabase
      .from("guests")
      .update({
        invitation_status: m.invitation_status,
        number_of_attendees: attendeeCount,
        is_vegetarian: isVegetarian,
        vegetarian_attendees: isVegetarian ? 1 : 0,
        confirmation_notes: confirmation_notes ?? null,
        confirmed_at: m.invitation_status === "confirmed" ? now : null,
        declined_at: m.invitation_status === "declined" ? now : null,
      })
      .eq("id", m.guestId);

    if (guestError) return { error: "Error al guardar. Intenta de nuevo." };

    if (m.invitation_status === "declined") {
      await deleteGuestMealChoices(supabase, m.guestId, mealEventId ?? undefined);
    } else if (
      menuEnabled &&
      mealEventId &&
      m.entrada_diet &&
      m.entrada_option &&
      m.principal_diet &&
      m.principal_option &&
      m.postre_diet &&
      m.postre_option
    ) {
      const mealResult = await upsertGuestMealChoices(
        supabase,
        m.guestId,
        [
          {
            attendee_slot: 1,
            entrada_diet: m.entrada_diet,
            entrada_option: m.entrada_option as 1 | 2,
            principal_diet: m.principal_diet,
            principal_option: m.principal_option as 1 | 2,
            postre_diet: m.postre_diet,
            postre_option: m.postre_option as 1 | 2,
            is_vegetarian: deriveIsVegetarianFromMealChoice({ principal_diet: m.principal_diet }),
          },
        ],
        mealEventId
      );
      if ("error" in mealResult) return { error: mealResult.error };
    } else if (m.invitation_status === "confirmed") {
      await deleteGuestMealChoices(supabase, m.guestId, mealEventId ?? undefined);
    }

    const syncResult = await syncGuestLegacyToPrimaryParticipation(supabase, m.guestId, {
      invitation_status: m.invitation_status,
      number_of_attendees: attendeeCount,
      vegetarian_attendees: isVegetarian ? 1 : 0,
      is_vegetarian: isVegetarian,
      confirmation_notes: confirmation_notes ?? null,
      confirmed_at: m.invitation_status === "confirmed" ? now : null,
      declined_at: m.invitation_status === "declined" ? now : null,
      max_attendees: maxAttendeesByGuestId[m.guestId] ?? 1,
    });
    if ("error" in syncResult) return { error: syncResult.error };

    if (isMultiEventWeddingEnabled() && wedding_event_id) {
      const primaryEvent = await getPrimaryEvent();
      if (primaryEvent && wedding_event_id !== primaryEvent.id) {
        const { data: part } = await supabase
          .from("guest_event_participation")
          .select("id, invited")
          .eq("guest_id", m.guestId)
          .eq("wedding_event_id", wedding_event_id)
          .maybeSingle();

        if (part?.invited) {
          const { error: partError } = await supabase
            .from("guest_event_participation")
            .update({
              rsvp_status: m.invitation_status,
              number_of_attendees: attendeeCount,
              is_vegetarian: isVegetarian,
              vegetarian_attendees: isVegetarian ? 1 : 0,
              confirmation_notes: confirmation_notes ?? null,
              confirmed_at: m.invitation_status === "confirmed" ? now : null,
              declined_at: m.invitation_status === "declined" ? now : null,
            })
            .eq("guest_id", m.guestId)
            .eq("wedding_event_id", wedding_event_id);

          if (partError) return { error: "Error al guardar. Intenta de nuevo." };
        }
      }
    }
  }

  await syncFamilyAggregates(supabase, primary.family_group_id, primary.id);

  await writeAuditLog({
    actorId: user.id,
    action: "family_rsvp_submitted",
    entity: "family_groups",
    entityId: primary.family_group_id,
    metadata: {
      member_count: members.length,
      confirmed: members.filter((m) => m.invitation_status === "confirmed").length,
    },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/guests");
  revalidatePath("/admin/mensajes");
  revalidatePath("/admin/wedding", "layout");
  return { success: true };
}

async function submitFamilyRsvpForEvent(
  formData: FormData,
  wedding_event_id: string
): Promise<FamilyRsvpActionResult> {
  const user = await requireViewerOrAdmin();
  const supabase = await createClient();

  const primary = await getPrimaryGuestForUser(supabase, user.id);
  if (!primary?.family_group_id) {
    return { error: "No tienes permiso para confirmar este grupo familiar." };
  }

  let membersRaw: unknown;
  try {
    membersRaw = JSON.parse(String(formData.get("members") ?? "[]"));
  } catch {
    return { error: "Datos de confirmación inválidos." };
  }

  const parsed = familyRsvpSchema.safeParse({
    members: membersRaw,
    confirmation_notes: formData.get("confirmation_notes") || undefined,
    wedding_event_id,
  });

  if (!parsed.success) {
    return { error: "Datos de confirmación inválidos. Revisa el menú seleccionado." };
  }

  const { members, confirmation_notes } = parsed.data;
  const menuEnabled = formData.get("menu_enabled") !== "false";
  const now = new Date().toISOString();
  const primaryEvent = await getPrimaryEvent();
  const isPrimaryEvent = primaryEvent?.id === wedding_event_id;
  const mealEventId = isPrimaryEvent ? wedding_event_id : null;
  const familyGroup = await getFamilyGroupForGuest(primary.id);

  const { data: groupMembers } = await supabase
    .from("guests")
    .select("id, max_attendees")
    .eq("family_group_id", primary.family_group_id)
    .eq("active", true)
    .is("deleted_at", null);

  const allowedIds = new Set((groupMembers ?? []).map((m) => m.id));
  const maxAttendeesByGuestId = Object.fromEntries(
    (groupMembers ?? []).map((m) => [m.id, m.max_attendees])
  );

  for (const m of members) {
    if (!allowedIds.has(m.guestId)) {
      return { error: "Uno de los miembros no pertenece a tu grupo." };
    }
    if (m.invitation_status === "confirmed" && menuEnabled && isPrimaryEvent) {
      const mealCheck = mealChoiceSchema.safeParse({
        attendee_slot: 1,
        entrada_diet: m.entrada_diet,
        entrada_option: m.entrada_option,
        principal_diet: m.principal_diet,
        principal_option: m.principal_option,
        postre_diet: m.postre_diet,
        postre_option: m.postre_option,
      });
      if (!mealCheck.success) {
        return { error: "Selecciona el menú completo de cada persona que asiste." };
      }
    }
  }

  for (const m of members) {
    const attendeeCount = m.invitation_status === "confirmed" ? 1 : 0;
    let isVegetarian: boolean | null = null;

    if (m.invitation_status === "confirmed" && m.principal_diet) {
      isVegetarian = deriveIsVegetarianFromMealChoice({ principal_diet: m.principal_diet });
    }

    const { data: part } = await supabase
      .from("guest_event_participation")
      .select("id, invited")
      .eq("guest_id", m.guestId)
      .eq("wedding_event_id", wedding_event_id)
      .maybeSingle();

    if (familyGroup) {
      if (
        !isFamilyMemberEligibleForEventRsvp(
          m.guestId,
          familyGroup,
          wedding_event_id,
          primaryEvent?.id ?? null
        )
      ) {
        return { error: "Un miembro no está invitado a este evento." };
      }
    } else if (!part?.invited) {
      return { error: "Un miembro no está invitado a este evento." };
    }

    const participationPayload = {
      rsvp_status: m.invitation_status,
      number_of_attendees: attendeeCount,
      is_vegetarian: isVegetarian,
      vegetarian_attendees: isVegetarian ? 1 : 0,
      confirmation_notes: confirmation_notes ?? null,
      confirmed_at: m.invitation_status === "confirmed" ? now : null,
      declined_at: m.invitation_status === "declined" ? now : null,
    };

    if (part) {
      const { error: partError } = await supabase
        .from("guest_event_participation")
        .update(participationPayload)
        .eq("guest_id", m.guestId)
        .eq("wedding_event_id", wedding_event_id);

      if (partError) return { error: "Error al guardar. Intenta de nuevo." };
    } else {
      const { error: partError } = await supabase.from("guest_event_participation").insert({
        guest_id: m.guestId,
        wedding_event_id,
        invited: true,
        max_attendees: maxAttendeesByGuestId[m.guestId] ?? 1,
        ...participationPayload,
      });

      if (partError) return { error: "Error al guardar. Intenta de nuevo." };
    }

    if (isPrimaryEvent) {
      const { error: guestError } = await supabase
        .from("guests")
        .update({
          invitation_status: m.invitation_status,
          number_of_attendees: attendeeCount,
          is_vegetarian: isVegetarian,
          vegetarian_attendees: isVegetarian ? 1 : 0,
          confirmation_notes: confirmation_notes ?? null,
          confirmed_at: m.invitation_status === "confirmed" ? now : null,
          declined_at: m.invitation_status === "declined" ? now : null,
        })
        .eq("id", m.guestId);

      if (guestError) return { error: "Error al guardar. Intenta de nuevo." };

      if (m.invitation_status === "declined") {
        await deleteGuestMealChoices(supabase, m.guestId, mealEventId ?? undefined);
      } else if (
        menuEnabled &&
        mealEventId &&
        m.entrada_diet &&
        m.entrada_option &&
        m.principal_diet &&
        m.principal_option &&
        m.postre_diet &&
        m.postre_option
      ) {
        const mealResult = await upsertGuestMealChoices(
          supabase,
          m.guestId,
          [
            {
              attendee_slot: 1,
              entrada_diet: m.entrada_diet,
              entrada_option: m.entrada_option as 1 | 2,
              principal_diet: m.principal_diet,
              principal_option: m.principal_option as 1 | 2,
              postre_diet: m.postre_diet,
              postre_option: m.postre_option as 1 | 2,
              is_vegetarian: deriveIsVegetarianFromMealChoice({ principal_diet: m.principal_diet }),
            },
          ],
          mealEventId
        );
        if ("error" in mealResult) return { error: mealResult.error };
      } else if (m.invitation_status === "confirmed") {
        await deleteGuestMealChoices(supabase, m.guestId, mealEventId ?? undefined);
      }

      const syncResult = await syncGuestLegacyToPrimaryParticipation(supabase, m.guestId, {
        invitation_status: m.invitation_status,
        number_of_attendees: attendeeCount,
        vegetarian_attendees: isVegetarian ? 1 : 0,
        is_vegetarian: isVegetarian,
        confirmation_notes: confirmation_notes ?? null,
        confirmed_at: m.invitation_status === "confirmed" ? now : null,
        declined_at: m.invitation_status === "declined" ? now : null,
        max_attendees: maxAttendeesByGuestId[m.guestId] ?? 1,
      });
      if ("error" in syncResult) return { error: syncResult.error };
    }
  }

  if (isPrimaryEvent) {
    await syncFamilyAggregates(supabase, primary.family_group_id, primary.id);
  }

  await writeAuditLog({
    actorId: user.id,
    action: "family_rsvp_submitted",
    entity: "family_groups",
    entityId: primary.family_group_id,
    metadata: {
      wedding_event_id,
      member_count: members.length,
      confirmed: members.filter((m) => m.invitation_status === "confirmed").length,
    },
  });

  revalidatePath("/invite");
  revalidatePath("/admin/rsvp");
  revalidatePath("/admin/guests");
  revalidatePath("/admin/mensajes");
  revalidatePath("/admin/wedding", "layout");
  return { success: true };
}
