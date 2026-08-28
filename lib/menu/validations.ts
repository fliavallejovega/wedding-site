import { z } from "zod";
import type { GuestMealChoiceInput } from "@/lib/menu/types";

const fixedCourseDietSchema = z
  .enum(["standard", "vegetarian", "vegetarian_fixed"])
  .transform((d) => (d === "vegetarian" ? "vegetarian_fixed" : d));
export const guestCourseDietSchema = z.enum(["standard", "vegetarian", "vegetarian_fixed"]);
const postreDietSchema = z.literal("standard");
const optionSchema = z.coerce.number().int().refine((n) => n === 1 || n === 2);

export const mealChoiceSchema = z
  .object({
    attendee_slot: z.coerce.number().int().min(1),
    entrada_diet: fixedCourseDietSchema,
    entrada_option: optionSchema,
    principal_diet: fixedCourseDietSchema,
    principal_option: optionSchema,
    postre_diet: postreDietSchema,
    postre_option: optionSchema,
  })
  .refine((c) => c.entrada_diet === c.principal_diet, {
    message: "Selección de menú inconsistente.",
  });

export const mealChoicesArraySchema = z.array(mealChoiceSchema);

export function parseMealChoicesJson(raw: unknown): GuestMealChoiceInput[] | { error: string } {
  const parsed = mealChoicesArraySchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Selecciona el menú para cada asistente." };
  }
  return parsed.data.map((c) => ({
    ...c,
    is_vegetarian: c.principal_diet === "vegetarian_fixed",
  })) as GuestMealChoiceInput[];
}

export function validateMealChoicesForAttendees(
  choices: GuestMealChoiceInput[],
  attendeeCount: number
): { error: string } | { success: true } {
  if (attendeeCount <= 0) return { success: true };
  if (choices.length !== attendeeCount) {
    return { error: "Completa el menú de cada asistente." };
  }
  const slots = new Set(choices.map((c) => c.attendee_slot));
  for (let i = 1; i <= attendeeCount; i++) {
    if (!slots.has(i)) {
      return { error: `Completa el menú del asistente ${i}.` };
    }
  }
  return { success: true };
}
