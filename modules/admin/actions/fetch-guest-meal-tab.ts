"use server";

import { requireAdmin } from "@/lib/auth/session";
import {
  fetchAdminGuestMealRows,
  fetchMealSummaryByGuestId,
} from "@/modules/admin/queries/guest-meal-choices";

export type GuestMealTabData = {
  mealRows: Awaited<ReturnType<typeof fetchAdminGuestMealRows>>;
  mealSummaryByGuestId: Record<string, string | null>;
};

export async function fetchGuestMealTabData(): Promise<GuestMealTabData> {
  await requireAdmin();
  const [mealRows, mealSummaryByGuestId] = await Promise.all([
    fetchAdminGuestMealRows(),
    fetchMealSummaryByGuestId(),
  ]);
  return { mealRows, mealSummaryByGuestId };
}
