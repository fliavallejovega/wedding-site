import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { GuestForm } from "@/modules/admin/components/guest-form";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { listFamilyGroupsForPicker } from "@/modules/admin/queries/family-groups";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";

export const metadata = { title: "New Guest — CMS" };

export default async function NewGuestPage() {
  await requireAdmin();
  const supabase = await createClient();
  const multi = isMultiEventWeddingEnabled();

  const [{ data: invitationTypes }, weddingEvents, familyGroups] = await Promise.all([
    supabase
      .from("invitation_types")
      .select("id, slug, name, active, created_at")
      .eq("active", true),
    multi ? getWeddingEventsAdmin() : Promise.resolve([]),
    listFamilyGroupsForPicker(),
  ]);

  return (
    <div>
      <Link
        href="/admin/guests"
        className="inline-flex items-center text-sm text-neutral-500 hover:text-neutral-900 mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back to guests
      </Link>

      <h1 className="text-2xl font-semibold text-neutral-900 mb-6">
        New guest
      </h1>

      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <GuestForm
          mode="create"
          invitationTypes={invitationTypes ?? []}
          weddingEvents={weddingEvents}
          multiEventEnabled={multi}
          familyGroups={familyGroups}
        />
      </div>
    </div>
  );
}
