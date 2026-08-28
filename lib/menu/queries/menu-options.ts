import { adminClient } from "@/lib/supabase/admin";
import type {
  MenuCourse,
  MenuDiet,
  MenuOptionIndex,
  MenuCourseOption,
  MenuOptionsByDiet,
  WeddingMenuCatalog,
  WeddingMenuOptionRow,
} from "@/lib/menu/types";
import { MENU_DIETS } from "@/lib/menu/types";

function emptyMenuByDiet(): MenuOptionsByDiet {
  return {
    entrada: ["", ""],
    principal: ["", ""],
    postre: ["", ""],
  };
}

function emptyPrincipalDescriptions(): WeddingMenuCatalog["principalDescriptions"] {
  return {
    standard: ["", ""],
    vegetarian: ["", ""],
    vegetarian_fixed: ["", ""],
  };
}

export function buildMenuCatalog(rows: WeddingMenuOptionRow[]): WeddingMenuCatalog {
  const catalog: WeddingMenuCatalog = {
    standard: emptyMenuByDiet(),
    vegetarian: emptyMenuByDiet(),
    vegetarian_fixed: emptyMenuByDiet(),
    principalDescriptions: emptyPrincipalDescriptions(),
  };

  for (const row of rows) {
    const diet = row.diet as MenuDiet;
    const course = row.course as MenuCourse;
    if (diet !== "standard" && diet !== "vegetarian" && diet !== "vegetarian_fixed") continue;
    if (course !== "entrada" && course !== "principal" && course !== "postre") continue;

    const optionIndex = Number(row.option_index);
    const idx = optionIndex === 1 ? 0 : 1;
    catalog[diet][course][idx] = row.label?.trim() ?? "";

    if (course === "principal" && row.description?.trim()) {
      catalog.principalDescriptions[diet][idx] = row.description.trim();
    }
  }

  return catalog;
}

/**
 * Catálogo del banquete por evento (server-only). Bypassa RLS: contenido público
 * para invitados. Civil y Religiosa pueden tener menús distintos.
 */
export async function fetchWeddingMenuOptions(
  weddingEventId: string
): Promise<WeddingMenuCatalog> {
  const { data, error } = await adminClient
    .from("wedding_menu_options")
    .select("id, course, diet, option_index, label, description")
    .eq("wedding_event_id", weddingEventId)
    .order("course")
    .order("diet")
    .order("option_index");

  if (error) throw error;
  return buildMenuCatalog((data ?? []) as WeddingMenuOptionRow[]);
}

/**
 * Catálogos de banquete de varios eventos a la vez, indexados por wedding_event_id.
 * Útil para vistas admin que agregan elecciones de invitados de distintos eventos.
 */
export async function fetchWeddingMenuOptionsByEvent(
  weddingEventIds: string[]
): Promise<Record<string, WeddingMenuCatalog>> {
  const result: Record<string, WeddingMenuCatalog> = {};
  if (weddingEventIds.length === 0) return result;

  const { data, error } = await adminClient
    .from("wedding_menu_options")
    .select("id, wedding_event_id, course, diet, option_index, label, description")
    .in("wedding_event_id", weddingEventIds)
    .order("course")
    .order("diet")
    .order("option_index");

  if (error) throw error;

  const rowsByEvent = new Map<string, WeddingMenuOptionRow[]>();
  for (const row of (data ?? []) as (WeddingMenuOptionRow & { wedding_event_id: string })[]) {
    const list = rowsByEvent.get(row.wedding_event_id) ?? [];
    list.push(row);
    rowsByEvent.set(row.wedding_event_id, list);
  }
  for (const eventId of weddingEventIds) {
    result[eventId] = buildMenuCatalog(rowsByEvent.get(eventId) ?? []);
  }
  return result;
}

export function getMenuOptionLabel(
  catalog: WeddingMenuCatalog,
  diet: MenuDiet,
  course: MenuCourse,
  optionIndex: MenuOptionIndex
): string {
  const idx = optionIndex === 1 ? 0 : 1;
  return catalog[diet][course][idx]?.trim() || "—";
}

export function getMenuOptionDescription(
  catalog: WeddingMenuCatalog,
  diet: MenuDiet,
  course: MenuCourse,
  optionIndex: MenuOptionIndex
): string | null {
  if (course !== "principal") return null;
  const idx = optionIndex === 1 ? 0 : 1;
  const text = catalog.principalDescriptions?.[diet]?.[idx]?.trim();
  return text || null;
}

export function getCourseOptions(
  catalog: WeddingMenuCatalog,
  course: MenuCourse,
  diets: MenuDiet[] = MENU_DIETS
): MenuCourseOption[] {
  const options: MenuCourseOption[] = [];
  for (const diet of diets) {
    for (const option_index of [1, 2] as const) {
      const label = getMenuOptionLabel(catalog, diet, course, option_index);
      if (!label || label === "—") continue;
      const description =
        course === "principal"
          ? getMenuOptionDescription(catalog, diet, course, option_index) ?? undefined
          : undefined;
      options.push({
        diet,
        option_index,
        label,
        description,
        isVegetarian: diet === "vegetarian",
      });
    }
  }
  return options;
}
