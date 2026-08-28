"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/server/admin/audit";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { resolveParticipationForGuestForm } from "@/lib/wedding-events/inherit-group-participation";
import { upsertGuestParticipations } from "@/modules/admin/actions/participation";
import { seedPrimaryParticipationForGuest } from "@/lib/wedding-events/seed-participation";

export type ActionResult = { error: string } | { success: true; id?: string };

const nameSchema = z.string().min(1, "Nombre requerido").max(120);

async function resolveOrCreateFamilyGroupId(
  name: string
): Promise<{ id: string } | { error: string }> {
  const trimmed = name.trim();
  const { data: rows, error: listErr } = await adminClient
    .from("family_groups")
    .select("id, name");

  if (listErr) return { error: listErr.message };

  const existing = (rows ?? []).find(
    (r) => r.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) return { id: existing.id };

  const created = await createFamilyGroupAction(trimmed);
  if ("error" in created) return created;
  if (!created.id) return { error: "No se pudo crear el grupo." };
  return { id: created.id };
}

async function familyGroupHasPrimary(familyGroupId: string): Promise<boolean> {
  const { count, error } = await adminClient
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("family_group_id", familyGroupId)
    .eq("is_family_primary", true)
    .is("deleted_at", null);

  if (error) return false;
  return (count ?? 0) > 0;
}

/**
 * Asigna un invitado a un grupo por nombre (tabla `family_groups` + FK).
 * Sincroniza `family_group` (texto denormalizado) y `family_group_id`.
 */
export async function assignGuestToFamilyGroupByNameAction(
  guestId: string,
  groupName: string | null,
  options?: { makePrimary?: boolean }
): Promise<ActionResult> {
  await requireAdmin();

  const trimmed = groupName?.trim() ?? "";
  if (!trimmed) {
    return assignGuestToFamilyGroupAction(guestId, null);
  }

  const resolved = await resolveOrCreateFamilyGroupId(trimmed);
  if ("error" in resolved) return resolved;

  let isPrimary = options?.makePrimary ?? false;
  if (options?.makePrimary !== true && options?.makePrimary !== false) {
    const hasPrimary = await familyGroupHasPrimary(resolved.id);
    if (!hasPrimary) isPrimary = true;
  }

  return assignGuestToFamilyGroupAction(guestId, resolved.id, { isPrimary });
}

export async function createFamilyGroupAction(name: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = nameSchema.safeParse(name.trim());
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data, error } = await adminClient
    .from("family_groups")
    .insert({ name: parsed.data })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { error: "Ya existe un grupo con ese nombre." };
    return { error: error.message };
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "create_family_group",
    entity: "family_groups",
    entityId: data.id,
    metadata: { name: parsed.data },
  });

  revalidatePath("/admin/guests");
  return { success: true, id: data.id };
}

export async function addMemberToGroupAction(
  familyGroupId: string,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const invitationTypeId = String(formData.get("invitation_type_id") ?? "").trim();
  if (!invitationTypeId) return { error: "Selecciona un tipo de invitación." };

  const { data: group } = await adminClient
    .from("family_groups")
    .select("id, name")
    .eq("id", familyGroupId)
    .single();

  if (!group) return { error: "Grupo familiar no encontrado." };

  const { data: inserted, error } = await adminClient
    .from("guests")
    .insert({
      name: parsed.data,
      family_group_id: familyGroupId,
      family_group: group.name,
      invitation_type_id: invitationTypeId,
      is_family_primary: false,
      max_attendees: 1,
      approval_status: "pending",
      active: true,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  if (isMultiEventWeddingEnabled()) {
    const rows = await resolveParticipationForGuestForm(formData, familyGroupId);
    await upsertGuestParticipations(inserted.id, rows);
  } else {
    await seedPrimaryParticipationForGuest(inserted.id, 1);
  }

  await writeAuditLog({
    actorId: actor.id,
    action: "add_family_member",
    entity: "guests",
    entityId: inserted.id,
    metadata: { family_group_id: familyGroupId },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/admin/guests/grupos");
  revalidatePath(`/admin/guests/${inserted.id}`);
  return { success: true, id: inserted.id };
}

export async function setFamilyPrimaryAction(
  guestId: string,
  familyGroupId: string
): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: member } = await adminClient
    .from("guests")
    .select("id, family_group_id")
    .eq("id", guestId)
    .single();

  if (!member || member.family_group_id !== familyGroupId) {
    return { error: "El invitado no pertenece a ese grupo." };
  }

  await adminClient
    .from("guests")
    .update({ is_family_primary: false })
    .eq("family_group_id", familyGroupId);

  const { error } = await adminClient
    .from("guests")
    .update({ is_family_primary: true })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "set_family_primary",
    entity: "guests",
    entityId: guestId,
    metadata: { family_group_id: familyGroupId },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  return { success: true };
}

export async function removeMemberFromGroupAction(guestId: string): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: guest } = await adminClient
    .from("guests")
    .select("id, is_family_primary, family_group_id")
    .eq("id", guestId)
    .single();

  if (!guest?.family_group_id) return { error: "El invitado no está en un grupo." };
  if (guest.is_family_primary) {
    return { error: "No puedes quitar al titular del grupo. Designa otro titular primero." };
  }

  const { error } = await adminClient
    .from("guests")
    .update({
      family_group_id: null,
      family_group: null,
      is_family_primary: false,
    })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "remove_family_member",
    entity: "guests",
    entityId: guestId,
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  return { success: true };
}

export async function renameFamilyGroupAction(
  groupId: string,
  newName: string
): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = nameSchema.safeParse(newName.trim());
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { error } = await adminClient
    .from("family_groups")
    .update({ name: parsed.data })
    .eq("id", groupId);

  if (error) {
    if (error.code === "23505") return { error: "Ya existe un grupo con ese nombre." };
    return { error: error.message };
  }

  await adminClient
    .from("guests")
    .update({ family_group: parsed.data })
    .eq("family_group_id", groupId);

  await writeAuditLog({
    actorId: actor.id,
    action: "rename_family_group",
    entity: "family_groups",
    entityId: groupId,
    metadata: { name: parsed.data },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/admin/guests/grupos");
  return { success: true };
}

export async function deleteFamilyGroupAction(groupId: string): Promise<ActionResult> {
  const actor = await requireAdmin();

  const { data: group } = await adminClient
    .from("family_groups")
    .select("id, name")
    .eq("id", groupId)
    .single();

  if (!group) return { error: "Grupo familiar no encontrado." };

  const { error: unlinkErr } = await adminClient
    .from("guests")
    .update({
      family_group_id: null,
      family_group: null,
      is_family_primary: false,
    })
    .eq("family_group_id", groupId);

  if (unlinkErr) return { error: unlinkErr.message };

  const { error } = await adminClient.from("family_groups").delete().eq("id", groupId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "delete_family_group",
    entity: "family_groups",
    entityId: groupId,
    metadata: { name: group.name },
  });

  revalidatePath("/admin/guests");
  revalidatePath("/admin/guests/grupos");
  return { success: true };
}

export async function assignGuestToFamilyGroupAction(
  guestId: string,
  familyGroupId: string | null,
  options?: { isPrimary?: boolean }
): Promise<ActionResult> {
  const actor = await requireAdmin();

  let familyGroupName: string | null = null;
  if (familyGroupId) {
    const { data: group } = await adminClient
      .from("family_groups")
      .select("id, name")
      .eq("id", familyGroupId)
      .single();
    if (!group) return { error: "Grupo no encontrado." };
    familyGroupName = group.name;
  }

  if (options?.isPrimary && familyGroupId) {
    await adminClient
      .from("guests")
      .update({ is_family_primary: false })
      .eq("family_group_id", familyGroupId);
  }

  const { error } = await adminClient
    .from("guests")
    .update({
      family_group_id: familyGroupId,
      family_group: familyGroupName,
      is_family_primary: options?.isPrimary ?? false,
    })
    .eq("id", guestId);

  if (error) return { error: error.message };

  await writeAuditLog({
    actorId: actor.id,
    action: "assign_family_group",
    entity: "guests",
    entityId: guestId,
    metadata: { family_group_id: familyGroupId },
  });

  revalidatePath("/admin/guests");
  revalidatePath(`/admin/guests/${guestId}`);
  return { success: true };
}

/**
 * Enlaza `family_group` (texto) con `family_groups` si falta el FK.
 * Devuelve el `family_group_id` resultante o null si no hay grupo.
 */
export async function ensureGuestFamilyGroupLinked(
  guestId: string
): Promise<string | null> {
  const { data: guest } = await adminClient
    .from("guests")
    .select("id, family_group, family_group_id, is_family_primary")
    .eq("id", guestId)
    .is("deleted_at", null)
    .maybeSingle();

  if (!guest) return null;
  if (guest.family_group_id) return guest.family_group_id;

  const name = guest.family_group?.trim();
  if (!name) return null;

  const res = await assignGuestToFamilyGroupByNameAction(guestId, name, {
    makePrimary: guest.is_family_primary ? true : undefined,
  });
  if ("error" in res) return null;

  const { data: updated } = await adminClient
    .from("guests")
    .select("family_group_id")
    .eq("id", guestId)
    .single();

  return updated?.family_group_id ?? null;
}

/** Backfill masivo: enlaza todos los invitados con texto pero sin FK. */
export async function backfillUnlinkedFamilyGroupsAction(): Promise<
  ActionResult & { linked?: number }
> {
  await requireAdmin();

  const { data: guests, error } = await adminClient
    .from("guests")
    .select("id, family_group, is_family_primary")
    .is("deleted_at", null)
    .not("family_group", "is", null)
    .is("family_group_id", null);

  if (error) return { error: error.message };

  let linked = 0;
  for (const g of guests ?? []) {
    const name = g.family_group?.trim();
    if (!name) continue;
    const res = await assignGuestToFamilyGroupByNameAction(g.id, name, {
      makePrimary: g.is_family_primary ? true : undefined,
    });
    if ("success" in res) linked += 1;
  }

  revalidatePath("/admin/guests");
  revalidatePath("/admin/guests/grupos");
  return { success: true, linked };
}
