import { adminClient } from "@/lib/supabase/admin";
import { buildMenuCatalog } from "@/lib/menu/queries/menu-options";
import type { WeddingMenuCatalog, WeddingMenuOptionRow } from "@/lib/menu/types";

export async function fetchMenuCatalogAdmin(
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
