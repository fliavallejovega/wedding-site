"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { validateTypeBAssignment, validateTypeBFromForm } from "@/lib/invitation/validate-type-b-assignment";
import { writeAuditLog } from "@/server/admin/audit";
import type { GuestSide, GuestGender } from "@/types/database";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { resolveParticipationForGuestForm } from "@/lib/wedding-events/inherit-group-participation";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { upsertGuestParticipations } from "@/modules/admin/actions/participation";
import { seedPrimaryParticipationForGuest } from "@/lib/wedding-events/seed-participation";
import { assignGuestToFamilyGroupByNameAction } from "@/modules/admin/actions/family-groups";

function genderFromForm(formData: FormData): GuestGender {
  const v = String(formData.get("gender") ?? "unspecified").trim();
  if (v === "male" || v === "female" || v === "child" || v === "unspecified") return v;
  return "unspecified";
}

// ─── Schemas ─────────────────────────────────────────────────────────────────

const createGuestMinimalSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  invitation_type_id: z.string().uuid("Select a valid invitation type"),
  max_attendees: z.coerce.number().int().min(1).max(20).default(1),
});

const createGuestWithCredentialsSchema = createGuestMinimalSchema.extend({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(40, "Username too long")
    .regex(/^[a-z0-9_.-]+$/, "Username: lowercase letters, numbers, _ . - only"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const updateGuestSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .optional()
    .or(z.literal("")),
  invitation_type_id: z.string().uuid("Select a valid invitation type"),
  max_attendees: z.coerce.number().int().min(1).max(20).default(1),
  active: z.coerce.boolean(),
  gender: z.enum(["male", "female", "child", "unspecified"]),
  avatar_url: z.string().max(2000).optional().nullable(),
  avatar_style: z.string().max(80).optional().nullable(),
  dietary_notes: z.string().max(2000).optional().nullable(),
});

// ─── Actions ─────────────────────────────────────────────────────────────────

export type ActionResult = { error: string } | { success: true };

async function syncParticipationFromForm(
  guestId: string,
  formData: FormData,
  familyGroupId?: string | null
) {
  if (!isMultiEventWeddingEnabled()) {
    await seedPrimaryParticipationForGuest(
      guestId,
      Number(formData.get("max_attendees") || 1)
    );
    return;
  }
  const rows = await resolveParticipationForGuestForm(formData, familyGroupId);
  await upsertGuestParticipations(guestId, rows);
}

function familyGroupIdFromForm(formData: FormData): string | null {
  const id = String(formData.get("family_group_id") ?? "").trim();
  return id || null;
}

async function familyGroupInsertFields(
  familyGroupId: string | null
): Promise<
  | { family_group_id: string; family_group: string; is_family_primary: false }
  | Record<string, never>
  | { error: string }
> {
  if (!familyGroupId) return {};
  const { data: group, error } = await adminClient
    .from("family_groups")
    .select("id, name")
    .eq("id", familyGroupId)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!group) return { error: "Grupo familiar no encontrado." };
  return {
    family_group_id: group.id,
    family_group: group.name,
    is_family_primary: false,
  };
}

export async function createGuestAction(
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const rawUsername = String(formData.get("username") ?? "").trim();
  const rawPassword = String(formData.get("password") ?? "");

  if (!rawUsername) {
    const parsed = createGuestMinimalSchema.safeParse({
      name: formData.get("name"),
      invitation_type_id: formData.get("invitation_type_id"),
      max_attendees: formData.get("max_attendees"),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0].message };
    }

    const { name, invitation_type_id, max_attendees } = parsed.data;

    const typeFormCheck = await validateTypeBFromForm(invitation_type_id, formData);
    if ("error" in typeFormCheck) return { error: typeFormCheck.error };

    const familyGroupId = familyGroupIdFromForm(formData);
    const familyFields = await familyGroupInsertFields(familyGroupId);
    if ("error" in familyFields) return { error: familyFields.error };

    const { data: inserted, error: guestError } = await adminClient
      .from("guests")
      .insert({
        name,
        invitation_type_id,
        max_attendees,
        gender: genderFromForm(formData),
        profile_id: null,
        username: null,
        technical_email: null,
        approval_status: "pending",
        active: false,
        ...familyFields,
      })
      .select("id")
      .single();

    if (guestError) {
      return { error: guestError.message };
    }

    if (inserted?.id) {
      await syncParticipationFromForm(inserted.id, formData, familyGroupId);
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "create_guest",
      entity: "guests",
      entityId: inserted?.id,
      metadata: { name, pending_credentials: true, family_group_id: familyGroupId },
    });

    revalidatePath("/admin/guests");
    revalidatePath("/admin/seating");
    return { success: true };
  }

  const parsed = createGuestWithCredentialsSchema.safeParse({
    name: formData.get("name"),
    username: rawUsername,
    password: rawPassword,
    invitation_type_id: formData.get("invitation_type_id"),
    max_attendees: formData.get("max_attendees"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { name, username, password, invitation_type_id, max_attendees } =
    parsed.data;

  const typeFormCheck = await validateTypeBFromForm(invitation_type_id, formData);
  if ("error" in typeFormCheck) return { error: typeFormCheck.error };

  const familyGroupId = familyGroupIdFromForm(formData);
  const familyFields = await familyGroupInsertFields(familyGroupId);
  if ("error" in familyFields) return { error: familyFields.error };

  const normalizedUsername = username.toLowerCase().trim();
  const technicalEmail = `${normalizedUsername}@guest.local`;

  // Check username uniqueness before creating auth user
  const { data: existing } = await adminClient
    .from("guests")
    .select("id")
    .eq("username", normalizedUsername)
    .is("deleted_at", null)
    .maybeSingle();

  if (existing) {
    return { error: "Username already taken." };
  }

  // Create auth user via service-role
  const { data: authData, error: authError } =
    await adminClient.auth.admin.createUser({
      email: technicalEmail,
      password,
      email_confirm: true,
    });

  if (authError || !authData.user) {
    const msg = authError?.message;
    const code = authError?.code;
    if (
      code === "email_exists" ||
      (msg && /already been registered|already registered|email exists/i.test(msg))
    ) {
      return {
        error:
          "Ese nombre de usuario ya tiene un correo técnico en Auth (usuario@guest.local). Prueba otro usuario o elimina el usuario huérfano en Supabase.",
      };
    }
    return { error: msg && msg.length < 400 ? msg : "No se pudo crear el usuario de acceso." };
  }

  const authUserId = authData.user.id;

  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", authUserId)
    .single();

  if (profileError || !profile) {
    const { data: newProfile, error: insertProfileError } = await adminClient
      .from("profiles")
      .insert({ user_id: authUserId, role: "viewer" })
      .select("id")
      .single();

    if (insertProfileError || !newProfile) {
      return { error: "Failed to create user profile." };
    }

    const now = new Date().toISOString();
    const { data: insertedGuest, error: guestError } = await adminClient.from("guests").insert({
      profile_id: newProfile.id,
      name,
      username: normalizedUsername,
      technical_email: technicalEmail,
      invitation_type_id,
      max_attendees,
      gender: genderFromForm(formData),
      approval_status: "approved",
      active: true,
      approved_at: now,
      approved_by: actor.id,
      credentials_generated_at: now,
      ...familyFields,
    }).select("id").single();

    if (guestError) {
      return { error: guestError.message };
    }

    if (insertedGuest?.id) {
      await syncParticipationFromForm(insertedGuest.id, formData, familyGroupId);
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "create_guest",
      entity: "guests",
      entityId: newProfile.id,
      metadata: { username: normalizedUsername, name },
    });

    revalidatePath("/admin/guests");
    revalidatePath("/admin/seating");
    return { success: true };
  }

  const now = new Date().toISOString();
  const { data: insertedGuest, error: guestError } = await adminClient.from("guests").insert({
    profile_id: profile.id,
    name,
    username: normalizedUsername,
    technical_email: technicalEmail,
    invitation_type_id,
    max_attendees,
    gender: genderFromForm(formData),
    approval_status: "approved",
    active: true,
    approved_at: now,
    approved_by: actor.id,
    credentials_generated_at: now,
    ...familyFields,
  }).select("id").single();

  if (guestError) {
    return { error: guestError.message };
  }

  if (insertedGuest?.id) {
    await syncParticipationFromForm(insertedGuest.id, formData, familyGroupId);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "create_guest",
    entity: "guests",
    entityId: profile.id,
    metadata: { username: normalizedUsername, name },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/admin/seating");
  return { success: true };
}

export async function updateGuestAction(
  guestId: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const parsed = updateGuestSchema.safeParse({
    name: formData.get("name"),
    password: formData.get("password"),
    invitation_type_id: formData.get("invitation_type_id"),
    max_attendees: formData.get("max_attendees"),
    active: formData.get("active"),
    gender: genderFromForm(formData),
    avatar_url: (() => {
      const v = String(formData.get("avatar_url") ?? "").trim();
      return v.length ? v : null;
    })(),
    avatar_style: (() => {
      const v = String(formData.get("avatar_style") ?? "").trim();
      return v.length ? v : null;
    })(),
    dietary_notes: (() => {
      const v = String(formData.get("dietary_notes") ?? "").trim();
      return v.length ? v : null;
    })(),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { name, password, invitation_type_id, max_attendees, active, gender, avatar_url, avatar_style, dietary_notes } =
    parsed.data;

  const typeCheck = await validateTypeBAssignment(guestId, invitation_type_id, {
    formData,
  });
  if ("error" in typeCheck) return { error: typeCheck.error };

  const { error: guestError } = await adminClient
    .from("guests")
    .update({
      name,
      invitation_type_id,
      max_attendees,
      active,
      gender,
      ...(gender === "unspecified" ? { seating_ceremony_side: null } : {}),
      avatar_url: avatar_url ?? null,
      avatar_style: avatar_style ?? null,
      dietary_notes: dietary_notes ?? null,
    })
    .eq("id", guestId);

  if (guestError) {
    return { error: guestError.message };
  }

  await syncParticipationFromForm(guestId, formData);

  if (password && password.length >= 8) {
    const { data: guestRow } = await adminClient
      .from("guests")
      .select("profile_id")
      .eq("id", guestId)
      .single();

    if (guestRow?.profile_id) {
      const { data: profileRow } = await adminClient
        .from("profiles")
        .select("user_id")
        .eq("id", guestRow.profile_id)
        .single();

      if (profileRow) {
        await adminClient.auth.admin.updateUserById(profileRow.user_id, {
          password,
        });

        await writeAuditLog({
          actorId: actor.id,
          action: "reset_guest_password",
          entity: "guests",
          entityId: guestId,
        });
      }
    }
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "update_guest",
    entity: "guests",
    entityId: guestId,
    metadata: { name, active, max_attendees },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/admin/seating");
  revalidatePath(`/admin/guests/${guestId}`);
  return { success: true };
}

export async function patchGuestInlineAction(
  guestId: string,
  data: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    invitation_type_id?: string | null;
    family_group?: string | null;
    side?: string | null;
    seating_ceremony_side?: GuestSide | null;
    gender?: GuestGender | null;
    avatar_url?: string | null;
    avatar_style?: string | null;
    dietary_notes?: string | null;
    vegetarian_attendees?: number;
    confirmation_notes?: string | null;
  }
): Promise<ActionResult> {
  await requireAdmin();

  if ("family_group" in data) {
    return assignGuestToFamilyGroupByNameAction(
      guestId,
      (data.family_group as string | null) ?? null
    );
  }

  const patch: {
    name?: string;
    phone?: string | null;
    email?: string | null;
    invitation_type_id?: string | null;
    family_group?: string | null;
    side?: GuestSide | null;
    seating_ceremony_side?: GuestSide | null;
    gender?: GuestGender;
    avatar_url?: string | null;
    avatar_style?: string | null;
    dietary_notes?: string | null;
    vegetarian_attendees?: number;
    confirmation_notes?: string | null;
  } = {};
  if ("name" in data) {
    const n = (data.name ?? "").trim();
    if (n.length < 2) return { error: "El nombre debe tener al menos 2 caracteres." };
    patch.name = n;
  }
  if ("phone" in data) patch.phone = (data.phone as string) || null;
  if ("email" in data) patch.email = (data.email as string) || null;
  if ("invitation_type_id" in data) {
    const nextTypeId = (data.invitation_type_id as string) || null;
    const typeCheck = await validateTypeBAssignment(guestId, nextTypeId);
    if ("error" in typeCheck) return { error: typeCheck.error };
    patch.invitation_type_id = nextTypeId;
  }
  if ("side" in data) {
    const s = data.side;
    patch.side = s === "novio" || s === "novia" ? s : null;
  }
  if ("seating_ceremony_side" in data) {
    const s = data.seating_ceremony_side;
    patch.seating_ceremony_side = s === "novio" || s === "novia" ? s : null;
  }
  if ("gender" in data && data.gender != null) {
    const g = data.gender;
    patch.gender = ["male", "female", "child", "unspecified"].includes(g) ? g : "unspecified";
  }
  if ("avatar_url" in data) patch.avatar_url = data.avatar_url?.trim() || null;
  if ("avatar_style" in data) patch.avatar_style = data.avatar_style?.trim() || null;
  if ("dietary_notes" in data) patch.dietary_notes = data.dietary_notes?.trim() || null;
  if ("vegetarian_attendees" in data && data.vegetarian_attendees != null) {
    const v = Number(data.vegetarian_attendees);
    if (!Number.isInteger(v) || v < 0) return { error: "Vegetarianos debe ser un número entero ≥ 0." };
    patch.vegetarian_attendees = v;
  }
  if ("confirmation_notes" in data) patch.confirmation_notes = data.confirmation_notes?.trim() || null;

  const { error } = await adminClient.from("guests").update(patch).eq("id", guestId);
  if (error) return { error: error.message };

  revalidatePath("/admin/guests");
  revalidatePath("/admin/seating");
  return { success: true };
}

export async function resetGuestPasswordInlineAction(
  guestId: string,
  password: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  if (password.length < 4) return { error: "Contraseña muy corta (mínimo 4 caracteres)." };

  const { data: guestRow } = await adminClient
    .from("guests")
    .select("profile_id, username")
    .eq("id", guestId)
    .single();

  if (!guestRow?.profile_id) {
    return { error: "Este invitado no tiene cuenta de acceso aún." };
  }

  const { data: profileRow } = await adminClient
    .from("profiles")
    .select("user_id")
    .eq("id", guestRow.profile_id)
    .single();

  if (!profileRow) return { error: "Perfil no encontrado." };

  const { error } = await adminClient.auth.admin.updateUserById(profileRow.user_id, {
    password,
  });

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "reset_guest_password",
    entity: "guests",
    entityId: guestId,
    metadata: { username: guestRow.username },
  });

  revalidatePath("/admin/guests");
  return { success: true };
}

export async function softDeleteGuestAction(
  guestId: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { error } = await adminClient
    .from("guests")
    .update({ deleted_at: new Date().toISOString(), active: false })
    .eq("id", guestId);

  if (error) {
    return { error: error.message };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_guest",
    entity: "guests",
    entityId: guestId,
  });

  revalidatePath("/admin/guests");
  return { success: true };
}
