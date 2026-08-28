import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/session";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { isMissingColumnError } from "@/modules/admin/queries/list-guests";
import { getParticipationsForGuest } from "@/modules/admin/actions/participation";
import { GuestForm } from "@/modules/admin/components/guest-form";
import { GuestFamilyPanel } from "@/modules/admin/components/guest-family-panel";
import { ensureGuestFamilyGroupLinked } from "@/modules/admin/actions/family-groups";
import { RevertGuestInvitationButton } from "@/modules/admin/components/revert-guest-invitation-button";
import { EventGuestsList, isEventGuestsRoute } from "@/modules/admin/components/event-guests-list";
import type { ParticipationFormState } from "@/modules/admin/components/guest-participation-fields";

export const metadata = { title: "Guest — CMS" };

export default async function GuestOrEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (await isEventGuestsRoute(id)) {
    return <EventGuestsList eventSlug={id} />;
  }

  await requireAdmin();
  const multi = isMultiEventWeddingEnabled();
  const supabase = await createClient();

  const guestSelectExtended =
    "id, name, email, phone, side, seating_ceremony_side, username, technical_email, active, invitation_type_id, profile_id, invitation_status, approval_status, number_of_attendees, vegetarian_attendees, is_vegetarian, max_attendees, confirmed_at, declined_at, confirmation_notes, approved_at, approved_by, invitation_sent_at, invitation_email_delivered_at, invitation_email_opened_at, whatsapp_sent_at, first_login_at, whatsapp_followup_sent_at, credentials_generated_at, import_batch_id, raw_import_data, import_notes, family_group, family_group_id, is_family_primary, deleted_at, created_at, updated_at, reception_rsvp_status, reception_attendees, reception_confirmed_at, reception_declined_at, gender, avatar_url, avatar_style, dietary_notes, attends_party";
  const guestSelectBase =
    "id, name, email, phone, side, seating_ceremony_side, username, technical_email, active, invitation_type_id, profile_id, invitation_status, approval_status, number_of_attendees, vegetarian_attendees, max_attendees, confirmed_at, declined_at, confirmation_notes, approved_at, approved_by, invitation_sent_at, invitation_email_delivered_at, invitation_email_opened_at, whatsapp_sent_at, credentials_generated_at, import_batch_id, raw_import_data, import_notes, family_group, deleted_at, created_at, updated_at, reception_rsvp_status, reception_attendees, reception_confirmed_at, reception_declined_at, gender, avatar_url, avatar_style, dietary_notes";

  const fullGuest = await adminClient
    .from("guests")
    .select(guestSelectExtended)
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  let guest = fullGuest.data;
  if (fullGuest.error && isMissingColumnError(fullGuest.error.message)) {
    const baseGuest = await adminClient
      .from("guests")
      .select(guestSelectBase)
      .eq("id", id)
      .is("deleted_at", null)
      .single();
    guest = baseGuest.data
      ? {
          ...baseGuest.data,
          is_vegetarian: null,
          attends_party: null,
          family_group_id: null,
          is_family_primary: false,
          first_login_at: null,
          whatsapp_followup_sent_at: null,
        }
      : null;
  }

  const [{ data: invitationTypes }, weddingEvents, participations] =
    await Promise.all([
    supabase
      .from("invitation_types")
      .select("id, slug, name, active, created_at")
      .eq("active", true),
    multi ? getWeddingEventsAdmin() : Promise.resolve([]),
    multi ? getParticipationsForGuest(id) : Promise.resolve([]),
  ]);

  if (!guest) notFound();

  let familyGroupId = guest.family_group_id;
  if (!familyGroupId && guest.family_group?.trim()) {
    familyGroupId = await ensureGuestFamilyGroupLinked(guest.id);
    if (familyGroupId) {
      guest = { ...guest, family_group_id: familyGroupId };
    }
  }

  const [{ data: familyGroups }, familyMembersResult] = await Promise.all([
    supabase.from("family_groups").select("id, name").order("name"),
    familyGroupId
      ? adminClient
          .from("guests")
          .select("id, name, is_family_primary, invitation_status, is_vegetarian")
          .eq("family_group_id", familyGroupId)
          .eq("active", true)
          .is("deleted_at", null)
          .order("is_family_primary", { ascending: false })
          .order("created_at", { ascending: true })
      : guest.family_group?.trim()
        ? adminClient
            .from("guests")
            .select("id, name, is_family_primary, invitation_status, is_vegetarian, family_group")
            .eq("active", true)
            .is("deleted_at", null)
            .ilike("family_group", guest.family_group.trim())
            .order("is_family_primary", { ascending: false })
            .order("created_at", { ascending: true })
        : Promise.resolve({
            data: [] as {
              id: string;
              name: string;
              is_family_primary: boolean;
              invitation_status: string;
              is_vegetarian: boolean | null;
            }[],
            error: null,
          }),
  ]);

  const familyMembers =
    familyMembersResult.error && isMissingColumnError(familyMembersResult.error.message)
      ? []
      : (familyMembersResult.data ?? []);

  const participationInitial: ParticipationFormState = {};
  for (const p of participations) {
    participationInitial[p.wedding_event_id] = {
      invited: p.invited,
      max_attendees: p.max_attendees,
    };
  }

  return (
    <div>
      <Link
        href="/admin/guests"
        className="inline-flex items-center text-sm text-neutral-500 hover:text-neutral-900 mb-6 transition-colors"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back to guests
      </Link>

      <div className="mb-1 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold text-neutral-900">
          {guest.name}
        </h1>
        <RevertGuestInvitationButton
          guestId={guest.id}
          guestName={guest.name}
          approvalStatus={guest.approval_status}
          invitationStatus={guest.invitation_status}
          variant="button"
        />
      </div>

      <div className="mb-6 space-y-3 text-sm">
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Correo de contacto
          </p>
          <p className="text-neutral-900 mt-0.5">
            {guest.email?.trim() ? guest.email : "Sin correo de contacto"}
          </p>
          <p className="text-xs text-neutral-400 mt-1">
            Para RSVP o comunicación; no es el usuario con el que inician sesión en la invitación.
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
            Acceso a la invitación (login)
          </p>
          <p className="text-neutral-900 mt-0.5">
            {guest.approval_status === "approved" && guest.credentials_generated_at
              ? <>Entra con tu <strong>nombre completo</strong>: <span className="font-medium">{guest.name}</span></>
              : "Se habilita al aprobar el invitado."}
          </p>
          {guest.username ? (
            <p className="text-xs text-neutral-400 mt-1 font-mono break-all">
              Cuenta técnica: {guest.technical_email ?? `${guest.username}@guest.local`}
            </p>
          ) : null}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 p-6 mb-6">
        <GuestFamilyPanel
          guest={guest}
          members={familyMembers ?? []}
          familyGroups={familyGroups ?? []}
          invitationTypes={invitationTypes ?? []}
        />
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <GuestForm
          mode="edit"
          guest={guest}
          invitationTypes={invitationTypes ?? []}
          weddingEvents={weddingEvents}
          participationInitial={participationInitial}
          multiEventEnabled={multi}
        />
      </div>
    </div>
  );
}
