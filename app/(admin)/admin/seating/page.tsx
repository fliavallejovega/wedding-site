import { requireAdmin } from "@/lib/auth/session";
import { redirectLegacySeatingToPrimary } from "@/lib/wedding-events/legacy-redirects";
import { adminClient } from "@/lib/supabase/admin";
import { SeatingCanvasLoader as SeatingCanvas } from "@/modules/admin/components/seating-canvas-loader";
import { SeatingFullBleed } from "@/modules/admin/components/seating-full-bleed";

export const metadata = { title: "Mesas — CMS" };

export default async function SeatingPage() {
  await requireAdmin();
  await redirectLegacySeatingToPrimary();

  const [
    { data: tables },
    { data: assignments },
    { data: guests },
  ] = await Promise.all([
    adminClient
      .from("wedding_tables")
      .select("*")
      .order("table_number", { ascending: true, nullsFirst: false }),
    adminClient
      .from("table_assignments")
      .select("id, table_id, guest_id, seat_number"),
    adminClient
      .from("guests")
      .select(
        "id, name, side, seating_ceremony_side, invitation_status, max_attendees, number_of_attendees, approval_status, family_group, gender, avatar_url, avatar_style, confirmation_notes, dietary_notes"
      )
      .is("deleted_at", null)
      .order("family_group", { ascending: true, nullsFirst: false })
      .order("name"),
  ]);

  return (
    <SeatingFullBleed>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-neutral-200 bg-white">
        <div className="flex-shrink-0 border-b border-neutral-200 bg-white px-4 py-3 sm:px-6">
          <h1 className="text-lg font-semibold text-neutral-900 sm:text-xl">Plano de mesas</h1>
          <p className="text-sm text-neutral-500">
            Crea mesas y asigna invitados arrastrándolos desde el panel. En pantallas pequeñas el
            canvas sigue visible; el arrastre fino funciona mejor en tablet o escritorio.
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <SeatingCanvas
            initialTables={tables ?? []}
            initialAssignments={assignments ?? []}
            guests={guests ?? []}
          />
        </div>
      </div>
    </SeatingFullBleed>
  );
}
