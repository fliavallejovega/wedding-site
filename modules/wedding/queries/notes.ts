import { createClient } from "@/lib/supabase/server";
import type { WeddingNote } from "@/types/database";

export async function getNotes(): Promise<WeddingNote[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_notes")
    .select("*")
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as WeddingNote[];
}
