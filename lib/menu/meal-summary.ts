import { getMenuOptionLabel } from "@/lib/menu/queries/menu-options";
import type { GuestMealChoiceRow, MenuDiet } from "@/lib/menu/types";
import type { fetchMenuCatalogAdmin } from "@/modules/admin/queries/menu-options";

export function buildMealSummary(
  catalog: Awaited<ReturnType<typeof fetchMenuCatalogAdmin>>,
  choices: GuestMealChoiceRow[]
): string | null {
  if (choices.length === 0) return null;

  const parts = choices
    .sort((a, b) => a.attendee_slot - b.attendee_slot)
    .map((choice) => {
      const principalDiet = (choice.principal_diet ??
        (choice.is_vegetarian ? "vegetarian" : "standard")) as MenuDiet;
      const principal = getMenuOptionLabel(
        catalog,
        principalDiet,
        "principal",
        choice.principal_option
      );
      const prefix = choices.length > 1 ? `A${choice.attendee_slot}: ` : "";
      return `${prefix}${principal}`;
    });

  return parts.join(" · ");
}
