"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";
import { uploadToR2, deleteFromR2, extFromFilename } from "@/lib/r2/client";

export type ActionResult = { error: string } | { success: true };

const docSchema = z.object({
  title:         z.string().min(1, "Título requerido"),
  description:   z.string().optional(),
  document_type: z.enum(["contract","receipt","quote","invoice","image","pdf","other"]).default("other"),
  vendor_id:     z.string().uuid().nullable().optional(),
  budget_item_id: z.string().uuid().nullable().optional(),
});

export async function uploadDocumentAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const raw = Object.fromEntries(formData);
  const parsed = docSchema.safeParse({
    ...raw,
    vendor_id:      raw.vendor_id || null,
    budget_item_id: raw.budget_item_id || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Archivo requerido." };

  const MAX_SIZE = 20 * 1024 * 1024; // 20 MB
  if (file.size > MAX_SIZE) return { error: "El archivo no puede superar 20 MB." };

  const buffer = Buffer.from(new Uint8Array(await file.arrayBuffer()));
  const ext = extFromFilename(file.name) || "bin";
  const mimeType = file.type || "application/octet-stream";

  let uploadResult: { key: string; url: string };
  try {
    uploadResult = await uploadToR2(buffer, mimeType, "media");
  } catch {
    return { error: "Error al subir el archivo a R2." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("wedding_documents").insert({
    ...parsed.data,
    file_url: uploadResult.url,
    r2_key:   uploadResult.key,
    uploaded_by: actor.id,
  }).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "upload", entity: "wedding_documents", entityId: data?.id });
  revalidatePath("/admin/wedding/documents");
  return { success: true };
}

export async function deleteDocumentAction(id: string, r2Key: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_documents").delete().eq("id", id);
  if (error) return { error: error.message };

  try { await deleteFromR2(r2Key); } catch { /* non-fatal */ }

  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_documents", entityId: id });
  revalidatePath("/admin/wedding/documents");
  return { success: true };
}
