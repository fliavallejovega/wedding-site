import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { fetchFamilyGroupsAdmin } from "@/modules/admin/queries/family-groups";
import { FamilyGroupsManager } from "@/modules/admin/components/family-groups-manager";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Grupos familiares — CMS" };
export const dynamic = "force-dynamic";

export default async function FamilyGroupsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ groups, ungrouped, events }, { data: invitationTypes }] = await Promise.all([
    fetchFamilyGroupsAdmin(),
    supabase
      .from("invitation_types")
      .select("id, slug, name, active, created_at")
      .eq("active", true)
      .order("name"),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin/guests"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-7 px-2 text-neutral-500"
              )}
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1" />
              Invitados
            </Link>
          </div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2">
            <Users className="h-6 w-6 text-neutral-500" />
            Grupos familiares
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {groups.length} {groups.length === 1 ? "grupo" : "grupos"} ·{" "}
            {ungrouped.length} {ungrouped.length === 1 ? "invitado sin grupo" : "invitados sin grupo"}
            {events.length > 1 && ` · ${events.length} bodas`}
          </p>
        </div>
      </div>

      <FamilyGroupsManager
        groups={groups}
        ungrouped={ungrouped}
        invitationTypes={invitationTypes ?? []}
        events={events}
      />
    </div>
  );
}
