import { adminClient } from "@/lib/supabase/admin";
import { fetchMenuCatalogAdmin } from "@/modules/admin/queries/menu-options";
import { getMenuOptionLabel } from "@/lib/menu/queries/menu-options";
import { buildMealSummary } from "@/lib/menu/meal-summary";
import { getEventRsvpAdminRows } from "@/lib/wedding-events/event-scoped-queries";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import { emptyMenuCatalog, type GuestMealChoiceRow, type MenuDiet } from "@/lib/menu/types";
import { MENU_DIET_LABELS } from "@/lib/menu/types";
import { formatWeddingTableLabel } from "@/lib/seating/format-table-label";
import { resolveSeatingEventId } from "@/lib/wedding-events/resolve-seating-event";

const MEAL_CHOICE_ADMIN_SELECT =
  "id, guest_id, wedding_event_id, attendee_slot, is_vegetarian, entrada_diet, entrada_option, principal_diet, principal_option, postre_diet, postre_option";

export interface AdminGuestMealRow {
  guestId: string;
  guestName: string;
  familyGroup: string | null;
  attendeeSlot: number;
  attendeeLabel: string;
  tableLabel: string | null;
  isVegetarian: boolean | null;
  entrada: string;
  entradaDiet: string;
  principal: string;
  principalDiet: string;
  postre: string;
  postreDiet: string;
  invitationStatus: string;
  phone: string | null;
  notes: string | null;
  isComplete: boolean;
}

function dietLabel(diet: MenuDiet): string {
  return MENU_DIET_LABELS[diet];
}

export async function fetchAdminGuestMealRows(): Promise<AdminGuestMealRow[]> {
  // Banquete de la boda religiosa (evento primario).
  const primaryEvent = await getPrimaryEvent();
  const seatingEventId = await resolveSeatingEventId(primaryEvent?.id);

  if (!primaryEvent) {
    return fetchLegacyConfirmedGuestMealRows(null, seatingEventId);
  }

  let assignmentsQuery = adminClient
    .from("table_assignments")
    .select("guest_id, wedding_tables(table_number, name)");

  if (seatingEventId) {
    assignmentsQuery = assignmentsQuery.or(
      `wedding_event_id.eq.${seatingEventId},wedding_event_id.is.null`
    );
  }

  const [catalog, religiousRsvpRows, guestsResult, choicesResult, assignmentsResult] =
    await Promise.all([
      fetchMenuCatalogAdmin(primaryEvent.id),
      getEventRsvpAdminRows(primaryEvent.id),
      adminClient
        .from("guests")
        .select(
          "id, name, phone, family_group, invitation_status, confirmation_notes, number_of_attendees"
        )
        .eq("active", true)
        .is("deleted_at", null),
      adminClient
        .from("guest_meal_choices")
        .select(MEAL_CHOICE_ADMIN_SELECT)
        .eq("wedding_event_id", primaryEvent.id),
      assignmentsQuery,
    ]);

  if (guestsResult.error) throw guestsResult.error;
  if (choicesResult.error) throw choicesResult.error;
  if (assignmentsResult.error) throw assignmentsResult.error;

  const confirmedReligious = religiousRsvpRows.filter((r) => r.status === "confirmed");
  const guestById = new Map((guestsResult.data ?? []).map((g) => [g.id, g]));

  const tableLabelByGuestId = new Map<string, string | null>();
  for (const row of (assignmentsResult.data ?? []) as Array<{
    guest_id: string;
    wedding_tables: { table_number: number | null; name: string } | null;
  }>) {
    tableLabelByGuestId.set(row.guest_id, formatWeddingTableLabel(row.wedding_tables));
  }

  const choicesByGuest = new Map<string, GuestMealChoiceRow[]>();
  for (const row of (choicesResult.data ?? []) as GuestMealChoiceRow[]) {
    const list = choicesByGuest.get(row.guest_id) ?? [];
    list.push(row);
    choicesByGuest.set(row.guest_id, list);
  }

  const rows: AdminGuestMealRow[] = [];

  for (const rsvpRow of confirmedReligious) {
    const guest = guestById.get(rsvpRow.id);
    if (!guest) continue;

    const expectedSlots = Math.max(1, rsvpRow.attendees);
    const guestChoices = (choicesByGuest.get(guest.id) ?? []).sort(
      (a, b) => a.attendee_slot - b.attendee_slot
    );
    const tableLabel = tableLabelByGuestId.get(guest.id) ?? null;

    for (let slot = 1; slot <= expectedSlots; slot++) {
      const choice = guestChoices.find((c) => c.attendee_slot === slot);
      const attendeeLabel =
        expectedSlots === 1 ? guest.name : `${guest.name} — Asistente ${slot}`;

      if (!choice) {
        rows.push({
          guestId: guest.id,
          guestName: guest.name,
          familyGroup: guest.family_group,
          attendeeSlot: slot,
          attendeeLabel,
          tableLabel,
          isVegetarian: null,
          entrada: "—",
          entradaDiet: "",
          principal: "—",
          principalDiet: "",
          postre: "—",
          postreDiet: "",
          invitationStatus: rsvpRow.status,
          phone: guest.phone,
          notes: guest.confirmation_notes,
          isComplete: false,
        });
        continue;
      }

      const entradaDiet = choice.entrada_diet ?? (choice.is_vegetarian ? "vegetarian" : "standard");
      const principalDiet =
        choice.principal_diet ?? (choice.is_vegetarian ? "vegetarian" : "standard");
      const postreDiet =
        choice.postre_diet === "vegetarian" || choice.postre_diet === "vegetarian_fixed"
          ? "standard"
          : (choice.postre_diet ?? "standard");

      rows.push({
        guestId: guest.id,
        guestName: guest.name,
        familyGroup: guest.family_group,
        attendeeSlot: slot,
        attendeeLabel,
        tableLabel,
        isVegetarian: choice.is_vegetarian,
        entrada: getMenuOptionLabel(catalog, entradaDiet, "entrada", choice.entrada_option),
        entradaDiet: dietLabel(entradaDiet),
        principal: getMenuOptionLabel(
          catalog,
          principalDiet,
          "principal",
          choice.principal_option
        ),
        principalDiet: dietLabel(principalDiet),
        postre: getMenuOptionLabel(catalog, postreDiet, "postre", choice.postre_option),
        postreDiet: dietLabel(postreDiet),
        invitationStatus: rsvpRow.status,
        phone: guest.phone,
        notes: guest.confirmation_notes,
        isComplete: true,
      });
    }
  }

  return rows.sort((a, b) => a.guestName.localeCompare(b.guestName, "es"));
}

/** Sin evento primario configurado: invitados confirmados en tabla legacy `guests`. */
async function fetchLegacyConfirmedGuestMealRows(
  primaryEventId: string | null,
  seatingEventId: string | null
): Promise<AdminGuestMealRow[]> {
  let assignmentsQuery = adminClient
    .from("table_assignments")
    .select("guest_id, wedding_tables(table_number, name)");

  if (seatingEventId) {
    assignmentsQuery = assignmentsQuery.or(
      `wedding_event_id.eq.${seatingEventId},wedding_event_id.is.null`
    );
  }

  const [catalog, guestsResult, choicesResult, assignmentsResult] = await Promise.all([
    primaryEventId ? fetchMenuCatalogAdmin(primaryEventId) : Promise.resolve(emptyMenuCatalog()),
    adminClient
      .from("guests")
      .select(
        "id, name, phone, family_group, invitation_status, confirmation_notes, number_of_attendees"
      )
      .eq("active", true)
      .is("deleted_at", null)
      .eq("invitation_status", "confirmed"),
    (() => {
      let q = adminClient.from("guest_meal_choices").select(MEAL_CHOICE_ADMIN_SELECT);
      if (primaryEventId) q = q.eq("wedding_event_id", primaryEventId);
      return q;
    })(),
    assignmentsQuery,
  ]);

  if (guestsResult.error) throw guestsResult.error;
  if (choicesResult.error) throw choicesResult.error;
  if (assignmentsResult.error) throw assignmentsResult.error;

  const tableLabelByGuestId = new Map<string, string | null>();
  for (const row of (assignmentsResult.data ?? []) as Array<{
    guest_id: string;
    wedding_tables: { table_number: number | null; name: string } | null;
  }>) {
    tableLabelByGuestId.set(row.guest_id, formatWeddingTableLabel(row.wedding_tables));
  }

  const choicesByGuest = new Map<string, GuestMealChoiceRow[]>();
  for (const row of (choicesResult.data ?? []) as GuestMealChoiceRow[]) {
    const list = choicesByGuest.get(row.guest_id) ?? [];
    list.push(row);
    choicesByGuest.set(row.guest_id, list);
  }

  const rows: AdminGuestMealRow[] = [];

  for (const guest of guestsResult.data ?? []) {
    const expectedSlots = Math.max(1, guest.number_of_attendees ?? 1);
    const guestChoices = (choicesByGuest.get(guest.id) ?? []).sort(
      (a, b) => a.attendee_slot - b.attendee_slot
    );
    const tableLabel = tableLabelByGuestId.get(guest.id) ?? null;

    for (let slot = 1; slot <= expectedSlots; slot++) {
      const choice = guestChoices.find((c) => c.attendee_slot === slot);
      const attendeeLabel =
        expectedSlots === 1 ? guest.name : `${guest.name} — Asistente ${slot}`;

      if (!choice) {
        rows.push({
          guestId: guest.id,
          guestName: guest.name,
          familyGroup: guest.family_group,
          attendeeSlot: slot,
          attendeeLabel,
          tableLabel,
          isVegetarian: null,
          entrada: "—",
          entradaDiet: "",
          principal: "—",
          principalDiet: "",
          postre: "—",
          postreDiet: "",
          invitationStatus: guest.invitation_status,
          phone: guest.phone,
          notes: guest.confirmation_notes,
          isComplete: false,
        });
        continue;
      }

      const entradaDiet = choice.entrada_diet ?? (choice.is_vegetarian ? "vegetarian" : "standard");
      const principalDiet =
        choice.principal_diet ?? (choice.is_vegetarian ? "vegetarian" : "standard");
      const postreDiet =
        choice.postre_diet === "vegetarian" || choice.postre_diet === "vegetarian_fixed"
          ? "standard"
          : (choice.postre_diet ?? "standard");

      rows.push({
        guestId: guest.id,
        guestName: guest.name,
        familyGroup: guest.family_group,
        attendeeSlot: slot,
        attendeeLabel,
        tableLabel,
        isVegetarian: choice.is_vegetarian,
        entrada: getMenuOptionLabel(catalog, entradaDiet, "entrada", choice.entrada_option),
        entradaDiet: dietLabel(entradaDiet),
        principal: getMenuOptionLabel(
          catalog,
          principalDiet,
          "principal",
          choice.principal_option
        ),
        principalDiet: dietLabel(principalDiet),
        postre: getMenuOptionLabel(catalog, postreDiet, "postre", choice.postre_option),
        postreDiet: dietLabel(postreDiet),
        invitationStatus: guest.invitation_status,
        phone: guest.phone,
        notes: guest.confirmation_notes,
        isComplete: true,
      });
    }
  }

  return rows.sort((a, b) => a.guestName.localeCompare(b.guestName, "es"));
}

/** Resumen compacto de menú por invitado (principal) para la tabla de invitados. */
export async function fetchMealSummaryByGuestId(): Promise<Record<string, string | null>> {
  const primaryEvent = await getPrimaryEvent();
  const [catalog, choicesResult] = await Promise.all([
    primaryEvent ? fetchMenuCatalogAdmin(primaryEvent.id) : Promise.resolve(emptyMenuCatalog()),
    (() => {
      let q = adminClient.from("guest_meal_choices").select(MEAL_CHOICE_ADMIN_SELECT);
      if (primaryEvent) q = q.eq("wedding_event_id", primaryEvent.id);
      return q;
    })(),
  ]);

  if (choicesResult.error) throw choicesResult.error;

  const choicesByGuest = new Map<string, GuestMealChoiceRow[]>();
  for (const row of (choicesResult.data ?? []) as GuestMealChoiceRow[]) {
    const list = choicesByGuest.get(row.guest_id) ?? [];
    list.push(row);
    choicesByGuest.set(row.guest_id, list);
  }

  const result: Record<string, string | null> = {};
  for (const [guestId, choices] of choicesByGuest) {
    result[guestId] = buildMealSummary(catalog, choices);
  }
  return result;
}
