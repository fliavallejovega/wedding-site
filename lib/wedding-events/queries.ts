import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import type { WeddingEvent } from "./types";
import { isMultiEventSchemaMissing } from "./schema";

export const isMultiEventSchemaReady = cache(async function isMultiEventSchemaReady(): Promise<boolean> {
  const { error } = await adminClient.from("wedding_events").select("id").limit(1);
  if (!error) return true;
  if (isMultiEventSchemaMissing(error)) return false;
  throw new Error(error.message);
});

export async function getWeddingEvents(activeOnly = true): Promise<WeddingEvent[]> {
  const supabase = await createClient();
  let q = supabase
    .from("wedding_events")
    .select("*")
    .order("sort_order", { ascending: true });

  if (activeOnly) {
    q = q.eq("is_active", true);
  }

  const { data, error } = await q;
  if (error) {
    if (isMultiEventSchemaMissing(error)) return [];
    throw new Error(error.message);
  }
  return (data ?? []) as WeddingEvent[];
}

export const getWeddingEventsAdmin = cache(async function getWeddingEventsAdmin(): Promise<WeddingEvent[]> {
  const { data, error } = await adminClient
    .from("wedding_events")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    if (isMultiEventSchemaMissing(error)) return [];
    throw new Error(error.message);
  }
  return (data ?? []) as WeddingEvent[];
});

export const getPrimaryEvent = cache(async function getPrimaryEvent(): Promise<WeddingEvent | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_events")
    .select("*")
    .eq("is_primary", true)
    .maybeSingle();

  if (error) {
    if (isMultiEventSchemaMissing(error)) return null;
    throw new Error(error.message);
  }
  return (data as WeddingEvent | null) ?? null;
});

export async function getEventBySlug(slug: string): Promise<WeddingEvent | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_events")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    if (isMultiEventSchemaMissing(error)) return null;
    throw new Error(error.message);
  }
  return (data as WeddingEvent | null) ?? null;
}

export async function getEventById(id: string): Promise<WeddingEvent | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_events")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (isMultiEventSchemaMissing(error)) return null;
    throw new Error(error.message);
  }
  return (data as WeddingEvent | null) ?? null;
}
