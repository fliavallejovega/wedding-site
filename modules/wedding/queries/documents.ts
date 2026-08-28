import { createClient } from "@/lib/supabase/server";
import type { WeddingDocument } from "@/types/database";

export interface DocumentWithRelations extends WeddingDocument {
  vendor: { name: string } | null;
  budget_item: { name: string } | null;
}

export async function getDocuments(): Promise<DocumentWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_documents")
    .select(`*, vendor:wedding_vendors(name), budget_item:wedding_budget_items(name)`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as DocumentWithRelations[];
}
