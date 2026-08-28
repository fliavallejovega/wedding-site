import { requireAdmin } from "@/lib/auth/session";
import { adminClient } from "@/lib/supabase/admin";
import { resolveEventPageContext } from "@/lib/wedding-events/legacy-redirects";
import {
  getParticipationMapForEvent,
  scopeGuestsForEventSeating,
} from "@/lib/wedding-events/event-scoped-queries";
import { fetchParticipationForAdmin } from "@/lib/wedding-events/participation-admin";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { SeatingCanvasLoader as SeatingCanvas } from "@/modules/admin/components/seating-canvas-loader";
import { SeatingFullBleed } from "@/modules/admin/components/seating-full-bleed";
import type { InvitationStatus } from "@/types/database";

export async function EventSeatingView({ eventSlug }: { eventSlug: string }) {
  await requireAdmin();
  const { event } = await resolveEventPageContext(eventSlug, "/admin/seating");

  const weddingEvents = await getWeddingEventsAdmin();
  const activeEventIds = weddingEvents.filter((e) => e.is_active).map((e) => e.id);

  const [participationDetail, { participationByGuest }] = await Promise.all([
    getParticipationMapForEvent(event.id),
    fetchParticipationForAdmin(activeEventIds),
  ]);

  const [{ data: tables }, { data: assignments }, { data: guests }] = await Promise.all([
    adminClient
      .from("wedding_tables")
      .select("*")
      .eq("wedding_event_id", event.id)
      .order("table_number", { ascending: true, nullsFirst: false }),
    adminClient
      .from("table_assignments")
      .select("id, table_id, guest_id, seat_number")
      .eq("wedding_event_id", event.id),
    adminClient
      .from("guests")
      .select(
        "id, name, side, seating_ceremony_side, invitation_status, max_attendees, number_of_attendees, approval_status, family_group, gender, avatar_url, avatar_style, confirmation_notes, dietary_notes"
      )
      .is("deleted_at", null)
      .order("family_group", { ascending: true, nullsFirst: false })
      .order("name"),
  ]);

  const scopedGuests = scopeGuestsForEventSeating(
    (guests ?? []).map((g) => ({
      ...g,
      invitation_status: g.invitation_status as InvitationStatus,
      number_of_attendees: g.number_of_attendees ?? 0,
      max_attendees: g.max_attendees ?? 1,
    })),
    event.id,
    event.is_primary === true,
    participationByGuest,
    weddingEvents,
    participationDetail
  );

  return (
    <SeatingFullBleed>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border border-neutral-200 bg-white">
        <div className="flex-shrink-0 border-b border-neutral-200 bg-white px-4 py-3 sm:px-6">
          <h1 className="text-lg font-semibold text-neutral-900 sm:text-xl">
            Seating — {event.name}
          </h1>
          <p className="text-sm text-neutral-500">Plano de mesas para este evento.</p>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <SeatingCanvas
            initialTables={tables ?? []}
            initialAssignments={assignments ?? []}
            guests={scopedGuests}
            weddingEventId={event.id}
          />
        </div>
      </div>
    </SeatingFullBleed>
  );
}
