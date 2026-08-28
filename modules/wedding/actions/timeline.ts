"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/server/admin/audit";

export type ActionResult = { error: string } | { success: true };

const eventSchema = z.object({
  title:               z.string().min(1, "Título requerido"),
  description:         z.string().optional(),
  event_date:          z.string().nullable().optional(),
  start_time:          z.string().nullable().optional(),
  end_time:            z.string().nullable().optional(),
  duration_minutes:    z.coerce.number().nullable().optional(),
  location:            z.string().optional(),
  event_type:          z.enum(["preparation","ceremony","cocktail","reception","dinner","party","photo","video","transport","vendor","technical","other"]).default("other"),
  responsible_person:  z.string().optional(),
  vendor_id:           z.string().uuid().nullable().optional(),
  music_track_id:      z.string().uuid().nullable().optional(),
  cue_type:            z.enum(["manual","music","lighting","speech","entrance","exit","photo","video","none"]).default("none"),
  is_critical:         z.coerce.boolean().default(false),
  requires_microphone: z.coerce.boolean().default(false),
  requires_lighting:   z.coerce.boolean().default(false),
  requires_projector:  z.coerce.boolean().default(false),
  requires_music:      z.coerce.boolean().default(false),
  icon_key:            z.string().nullable().optional(),
  notes:               z.string().optional(),
  sort_order:          z.coerce.number().int().default(0),
  wedding_event_id:    z.string().uuid().nullable().optional(),
});

const trackSchema = z.object({
  title:           z.string().min(1, "Título requerido"),
  artist:          z.string().optional(),
  usage_context:   z.enum(["bride_entrance","groom_entrance","parents_entrance","wedding_party_entrance","rings","kiss","exit","first_dance","dinner","party","background","special_moment","other"]).default("other"),
  spotify_url:     z.string().optional(),
  youtube_url:     z.string().optional(),
  notes:           z.string().optional(),
});

function cleanEvent(raw: Record<string, FormDataEntryValue>) {
  return {
    ...raw,
    event_date:       raw.event_date === "" ? null : raw.event_date,
    start_time:       raw.start_time === "" ? null : raw.start_time,
    end_time:         raw.end_time === "" ? null : raw.end_time,
    duration_minutes: raw.duration_minutes === "" ? null : raw.duration_minutes,
    vendor_id:        raw.vendor_id === "" ? null : raw.vendor_id,
    music_track_id:   raw.music_track_id === "" ? null : raw.music_track_id,
    wedding_event_id: raw.wedding_event_id === "" ? null : raw.wedding_event_id,
    is_critical:      raw.is_critical === "on" || raw.is_critical === "true",
    requires_microphone: raw.requires_microphone === "on" || raw.requires_microphone === "true",
    requires_lighting:   raw.requires_lighting === "on" || raw.requires_lighting === "true",
    requires_projector:  raw.requires_projector === "on" || raw.requires_projector === "true",
    requires_music:      raw.requires_music === "on" || raw.requires_music === "true",
  };
}

export async function createTimelineEventAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = eventSchema.safeParse(cleanEvent(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { count } = await supabase.from("wedding_timeline_events").select("*", { count: "exact", head: true });
  const { data, error } = await supabase.from("wedding_timeline_events").insert({ ...parsed.data, sort_order: (count ?? 0) }).select("id").single();
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "create", entity: "wedding_timeline_events", entityId: data?.id });
  revalidatePath("/admin/wedding/timeline");
  revalidatePath("/admin/wedding/day-control");
  revalidatePath("/invite");
  return { success: true };
}

export async function updateTimelineEventAction(id: string, formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = eventSchema.safeParse(cleanEvent(Object.fromEntries(formData)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_timeline_events").update(parsed.data).eq("id", id);
  if (error) return { error: error.message };

  await writeAuditLog({ actorId: actor.id, action: "update", entity: "wedding_timeline_events", entityId: id });
  revalidatePath("/admin/wedding/timeline");
  revalidatePath("/admin/wedding/day-control");
  revalidatePath("/invite");
  return { success: true };
}

export async function reorderTimelineEventsAction(orderedIds: string[]): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const updates = orderedIds.map((id, i) => supabase.from("wedding_timeline_events").update({ sort_order: i }).eq("id", id));
  await Promise.all(updates);
  revalidatePath("/admin/wedding/timeline");
  revalidatePath("/admin/wedding/day-control");
  revalidatePath("/invite");
  return { success: true };
}

export async function deleteTimelineEventAction(id: string): Promise<ActionResult> {
  const actor = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("wedding_timeline_events").delete().eq("id", id);
  if (error) return { error: error.message };
  await writeAuditLog({ actorId: actor.id, action: "delete", entity: "wedding_timeline_events", entityId: id });
  revalidatePath("/admin/wedding/timeline");
  revalidatePath("/invite");
  return { success: true };
}

export async function createMusicTrackAction(formData: FormData): Promise<ActionResult> {
  const actor = await requireAdmin();
  const parsed = trackSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("wedding_music_tracks").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/admin/wedding/timeline");
  return { success: true };
}
