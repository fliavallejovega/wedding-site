import { z } from "zod";

/** Single hotel recommendation (Guest Experience). */
export const gxHotelItemSchema = z.object({
  id: z.string(),
  order: z.number().int().min(0),
  name: z.string(),
  image_url: z.string(),
  distance_text: z.string(),
  short_description: z.string(),
  booking_url: z.string(),
  maps_url: z.string(),
  price_range: z.string(),
  featured: z.boolean(),
});

/** Editorial schedule row (replaces free-text itinerary when non-empty). */
export const gxScheduleItemSchema = z.object({
  id: z.string(),
  order: z.number().int().min(0),
  time: z.string(),
  title: z.string(),
  description: z.string(),
  location: z.string(),
  icon: z.string(),
});

export const gxContextualNoteSchema = z.object({
  id: z.string(),
  order: z.number().int().min(0),
  title: z.string(),
  body: z.string(),
  icon: z.string().optional(),
});

export const gxDressPaletteSwatchSchema = z.object({
  hex: z.string(),
  label: z.string().optional(),
});

export type GxHotelItem = z.infer<typeof gxHotelItemSchema>;
export type GxScheduleItem = z.infer<typeof gxScheduleItemSchema>;
export type GxContextualNote = z.infer<typeof gxContextualNoteSchema>;
export type GxDressPaletteSwatch = z.infer<typeof gxDressPaletteSwatchSchema>;

const hotelsArraySchema = z.array(gxHotelItemSchema);
const scheduleArraySchema = z.array(gxScheduleItemSchema);
const contextualArraySchema = z.array(gxContextualNoteSchema);
const paletteArraySchema = z.array(gxDressPaletteSwatchSchema);
const galleryArraySchema = z.array(z.string());

export function parseGxHotelsJson(raw: string): GxHotelItem[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const r = hotelsArraySchema.safeParse(parsed);
    return r.success ? r.data.sort((a, b) => a.order - b.order) : [];
  } catch {
    return [];
  }
}

export function parseGxScheduleJson(raw: string): GxScheduleItem[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const r = scheduleArraySchema.safeParse(parsed);
    return r.success ? r.data.sort((a, b) => a.order - b.order) : [];
  } catch {
    return [];
  }
}

export function parseGxContextualNotesJson(raw: string): GxContextualNote[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const r = contextualArraySchema.safeParse(parsed);
    return r.success ? r.data.sort((a, b) => a.order - b.order) : [];
  } catch {
    return [];
  }
}

export function parseDressCodePaletteJson(raw: string): GxDressPaletteSwatch[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const r = paletteArraySchema.safeParse(parsed);
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

export function parseDressCodeGalleryJson(raw: string): string[] {
  if (!raw?.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const r = galleryArraySchema.safeParse(parsed);
    return r.success ? r.data.filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function stringifyGxJson<T>(value: T[]): string {
  return JSON.stringify(value);
}
