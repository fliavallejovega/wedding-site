"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X, CalendarDays, MapPin } from "lucide-react";
import { useReveal } from "@/hooks/use-reveal";
import {
  MemRsvpSuccessScreen,
  playMemRsvpSuccessFlow,
  type MemRsvpSuccessPhase,
} from "./mem-rsvp-success";
import { MemFamilyRsvpCard, ChoiceButton, sans } from "./mem-rsvp-card";
import { MemEventRsvp } from "./mem-event-rsvp";
import { submitFamilyEventRsvpAction } from "@/modules/guest/actions/family-rsvp";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import { resolveFamilyMembersForEventRsvp } from "@/lib/family-groups/resolve-family-event-members";
import type { WeddingMenuCatalog, GuestMealChoiceRow } from "@/lib/menu/types";
import { emptyMenuCatalog } from "@/lib/menu/types";
import {
  MemAttendeeMealForm,
  MemMealOrderReview,
  createEmptyAttendeeMeal,
  initAttendeeMealsFromRows,
  isAttendeeMealComplete,
  mealStateToPayload,
  type AttendeeMealState,
} from "./mem-meal-picker";
import type { MemoriesSectionId } from "@/lib/invitation/memories-section-visibility";

type RsvpChoice = "confirmed" | "declined";

type MemberState = {
  guestId: string;
  name: string;
  choice: RsvpChoice | null;
  meal: AttendeeMealState;
};

function formatEventDate(content: InvitationContent): string {
  if (!content.wedding_date?.trim()) return "";
  try {
    const d = new Date(content.wedding_date.slice(0, 10) + "T12:00:00");
    return d.toLocaleDateString("es-PA", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return content.wedding_date;
  }
}

function mealRowToState(row: GuestMealChoiceRow): AttendeeMealState {
  return initAttendeeMealsFromRows(1, [row])[0];
}

type Props = {
  invitedEvents: EventGuestRsvpState[];
  eventContents: Record<string, InvitationContent>;
  defaultTabId: string;
  primaryEventId: string | null;
  guestRsvp: GuestRsvpState | null;
  familyGroup: FamilyGroupRsvp | null;
  menuCatalog: WeddingMenuCatalog;
  mealChoicesByGuestId: Record<string, GuestMealChoiceRow[]>;
  avatarImgs: string[];
  sectionVisibilityByEventId: Record<string, Record<MemoriesSectionId, boolean>>;
  successConfirmedMessage?: string;
  successDeclinedMessage?: string;
  /** Only "invitation_type_b" weddings have a private party — see MEMORIES_SECTION_IDS "party" gate. */
  showPartyToggle?: boolean;
};

export function MemDualEventRsvp({
  invitedEvents,
  eventContents,
  defaultTabId,
  primaryEventId,
  guestRsvp,
  familyGroup,
  menuCatalog,
  mealChoicesByGuestId = {},
  avatarImgs,
  sectionVisibilityByEventId,
  successConfirmedMessage,
  successDeclinedMessage,
  showPartyToggle = false,
}: Props) {
  const isFamily =
    familyGroup !== null &&
    familyGroup.members.length > 1 &&
    familyGroup.isPrimaryViewer;

  if (!isFamily) {
    return (
      <DualIndividualRsvp
        invitedEvents={invitedEvents}
        eventContents={eventContents}
        defaultTabId={defaultTabId}
        primaryEventId={primaryEventId}
        guestRsvp={guestRsvp}
        menuCatalog={menuCatalog}
        mealChoicesByGuestId={mealChoicesByGuestId}
        avatarImgs={avatarImgs}
        sectionVisibilityByEventId={sectionVisibilityByEventId}
        successConfirmedMessage={successConfirmedMessage}
        successDeclinedMessage={successDeclinedMessage}
        showPartyToggle={showPartyToggle}
      />
    );
  }

  return (
    <DualFamilyRsvp
      invitedEvents={invitedEvents}
      eventContents={eventContents}
      defaultTabId={defaultTabId}
      primaryEventId={primaryEventId}
      familyGroup={familyGroup}
      menuCatalog={menuCatalog}
      mealChoicesByGuestId={mealChoicesByGuestId}
      sectionVisibilityByEventId={sectionVisibilityByEventId}
      successConfirmedMessage={successConfirmedMessage}
      successDeclinedMessage={successDeclinedMessage}
    />
  );
}

function DualIndividualRsvp({
  invitedEvents,
  eventContents,
  defaultTabId,
  primaryEventId,
  guestRsvp,
  menuCatalog,
  mealChoicesByGuestId,
  avatarImgs,
  sectionVisibilityByEventId,
  successConfirmedMessage,
  successDeclinedMessage,
  showPartyToggle = false,
}: Omit<Props, "familyGroup">) {
  const [activeId, setActiveId] = useState(
    defaultTabId || invitedEvents[0]?.weddingEventId || ""
  );
  const activeEvent = invitedEvents.find((e) => e.weddingEventId === activeId) ?? invitedEvents[0]!;
  const content = eventContents[activeEvent.weddingEventId] ?? ({} as InvitationContent);

  return (
    <section className="w-full px-5 py-16 text-center">
      <EventRsvpTabs
        events={invitedEvents}
        activeId={activeId}
        onSelect={setActiveId}
        className="mb-6"
      />
      <MemEventRsvp
        key={activeEvent.weddingEventId}
        event={activeEvent}
        guestId={guestRsvp?.id ?? ""}
        images={avatarImgs}
        deadline={content.rsvp_deadline}
        menuCatalog={menuCatalog}
        mealChoicesByGuestId={mealChoicesByGuestId}
        menuEnabled={sectionVisibilityByEventId[activeEvent.weddingEventId]?.menu ?? false}
        isPrimaryEvent={primaryEventId === activeEvent.weddingEventId}
        primaryEventId={primaryEventId}
        showPartyToggle={showPartyToggle}
        successConfirmedMessage={successConfirmedMessage ?? content.memories_rsvp_success_confirmed}
        successDeclinedMessage={successDeclinedMessage ?? content.memories_rsvp_success_declined}
      />
    </section>
  );
}

function DualFamilyRsvp({
  invitedEvents,
  eventContents,
  defaultTabId,
  primaryEventId,
  familyGroup,
  menuCatalog,
  mealChoicesByGuestId,
  sectionVisibilityByEventId,
  successConfirmedMessage,
  successDeclinedMessage,
}: Omit<Props, "guestRsvp" | "avatarImgs"> & { familyGroup: FamilyGroupRsvp }) {
  const router = useRouter();
  const ref = useReveal();
  const [activeId, setActiveId] = useState(
    defaultTabId || invitedEvents[0]?.weddingEventId || ""
  );
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successPhase, setSuccessPhase] = useState<MemRsvpSuccessPhase>("idle");
  const [notes, setNotes] = useState("");

  const activeEvent = invitedEvents.find((e) => e.weddingEventId === activeId) ?? invitedEvents[0]!;
  const content = eventContents[activeEvent.weddingEventId] ?? ({} as InvitationContent);
  const rsvpDeadline = content.rsvp_deadline?.trim() || "1 de julio de 2026";
  const menuEnabled =
    (sectionVisibilityByEventId[activeEvent.weddingEventId]?.menu ?? false) &&
    primaryEventId === activeEvent.weddingEventId;

  const eventDate = formatEventDate(content);
  const eventTime = content.ceremony_time?.trim() ?? "";
  const eventVenue = content.venue_name?.trim() ?? "";

  const [membersByEvent, setMembersByEvent] = useState<Record<string, MemberState[]>>(() => {
    const out: Record<string, MemberState[]> = {};
    for (const ev of invitedEvents) {
      out[ev.weddingEventId] = resolveFamilyMembersForEventRsvp(
        familyGroup,
        ev.weddingEventId,
        primaryEventId
      )
        .map((m) => {
          const access = m.eventAccess.find((e) => e.weddingEventId === ev.weddingEventId);
          const initialChoice: RsvpChoice | null =
            access?.rsvpStatus === "confirmed" || access?.rsvpStatus === "declined"
              ? access.rsvpStatus
              : null;
          const rows = (mealChoicesByGuestId[m.id] ?? []).filter(
            (r) => !r.wedding_event_id || r.wedding_event_id === ev.weddingEventId
          );
          return {
            guestId: m.id,
            name: m.name,
            choice: initialChoice,
            meal: rows[0] ? mealRowToState(rows[0]) : createEmptyAttendeeMeal(1),
          };
        });
    }
    return out;
  });

  const members = membersByEvent[activeEvent.weddingEventId] ?? [];
  const confirmedCount = members.filter((m) => m.choice === "confirmed").length;
  const vegetarianCount = members.filter((m) => {
    if (m.choice !== "confirmed") return false;
    return mealStateToPayload(m.meal)?.is_vegetarian === true;
  }).length;

  const allRespondedForEvent = (eventId: string) =>
    (membersByEvent[eventId] ?? []).every(
      (m) => m.choice === "confirmed" || m.choice === "declined"
    );

  function updateMember(guestId: string, patch: Partial<MemberState>) {
    setMembersByEvent((prev) => ({
      ...prev,
      [activeEvent.weddingEventId]: (prev[activeEvent.weddingEventId] ?? []).map((m) =>
        m.guestId === guestId ? { ...m, ...patch } : m
      ),
    }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    for (const m of members) {
      if (!m.choice) {
        setError(`Confirma la asistencia de ${m.name}.`);
        return;
      }
      if (m.choice === "confirmed" && menuEnabled && !isAttendeeMealComplete(m.meal)) {
        setError(`Completa el menú de ${m.name}.`);
        return;
      }
    }

    const payload = members.map((m) => {
      const mealPayload = mealStateToPayload(m.meal);
      return {
        guestId: m.guestId,
        invitation_status: m.choice!,
        is_vegetarian: mealPayload?.is_vegetarian ?? null,
        entrada_diet: mealPayload?.entrada_diet,
        entrada_option: mealPayload?.entrada_option,
        principal_diet: mealPayload?.principal_diet,
        principal_option: mealPayload?.principal_option,
        postre_diet: mealPayload?.postre_diet,
        postre_option: mealPayload?.postre_option,
      };
    });

    const fd = new FormData();
    fd.set("wedding_event_id", activeEvent.weddingEventId);
    fd.set("members", JSON.stringify(payload));
    fd.set("confirmation_notes", notes);
    fd.set("menu_enabled", menuEnabled ? "true" : "false");

    startTransition(async () => {
      const startedAt = Date.now();
      setSuccessPhase("submitting");
      const res = await submitFamilyEventRsvpAction(fd);
      if (res && "error" in res) {
        setError(res.error);
        setSuccessPhase("idle");
        return;
      }

      const variant = confirmedCount > 0 ? "confirmed" : "declined";
      await playMemRsvpSuccessFlow({
        startedAt,
        variant,
        setPhase: setSuccessPhase,
        onConfirmedNavigate: () => {
          router.refresh();
          const nextPending = invitedEvents.find(
            (ev) =>
              ev.weddingEventId !== activeEvent.weddingEventId &&
              ev.rsvpStatus === "pending"
          );
          if (nextPending) setActiveId(nextPending.weddingEventId);
        },
        onDeclinedComplete: () => {
          router.refresh();
        },
      });
    });
  }

  const showSuccessOverlay = successPhase !== "idle";
  const formLocked = isPending || showSuccessOverlay;
  const eventAllDone = allRespondedForEvent(activeEvent.weddingEventId);

  return (
    <section ref={ref} className="group w-full px-5 py-16 text-center">
      <MemFamilyRsvpCard
        title={familyGroup.name}
        deadline={rsvpDeadline}
        subtitle={`Confirma cada boda por separado antes del ${rsvpDeadline}.`}
      >
        <EventRsvpTabs
          events={invitedEvents}
          activeId={activeId}
          onSelect={setActiveId}
          className="mb-5"
        />

        {(eventDate || eventTime || eventVenue) && (
          <div className="mb-5 space-y-1 text-left">
            {(eventDate || eventTime) && (
              <p className="flex items-center gap-2 text-[14px]" style={{ color: "var(--text)" }}>
                <CalendarDays size={14} className="shrink-0 opacity-60" aria-hidden />
                {[eventDate, eventTime].filter(Boolean).join(" · ")}
              </p>
            )}
            {eventVenue && (
              <p className="flex items-center gap-2 text-[14px]" style={{ color: "var(--text-muted)" }}>
                <MapPin size={14} className="shrink-0 opacity-60" aria-hidden />
                {eventVenue}
              </p>
            )}
          </div>
        )}

        {showSuccessOverlay ? (
          <MemRsvpSuccessScreen
            phase={successPhase === "submitting" ? "submitting" : "success"}
            variant={confirmedCount > 0 ? "confirmed" : "declined"}
            message={confirmedCount > 0 ? successConfirmedMessage : successDeclinedMessage}
          />
        ) : eventAllDone && activeEvent.rsvpStatus !== "pending" ? (
          <div className="flex flex-col items-center mem-card-in text-center">
            <p className="text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}>
              {activeEvent.eventName}:{" "}
              {confirmedCount > 0
                ? `${confirmedCount} de ${members.length} asistirán`
                : "Grupo declinó"}
            </p>
            <button
              type="button"
              onClick={() => {
                const next = invitedEvents.find((ev) => ev.rsvpStatus === "pending");
                if (next) setActiveId(next.weddingEventId);
              }}
              className="mt-4 text-[13px] tracking-[0.18em] uppercase underline-offset-4"
              style={{ ...sans(), color: "var(--accent)" }}
            >
              {invitedEvents.some((ev) => ev.rsvpStatus === "pending")
                ? "Confirmar otro evento"
                : "Cambiar respuesta"}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4 text-left">
            {members.map((m) => (
              <div
                key={m.guestId}
                className="rounded-2xl px-4 py-3.5 space-y-3"
                style={{ border: "1px solid var(--divider)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[16px] font-medium" style={{ ...sans(), color: "var(--text)" }}>
                      {m.name}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <span
                        className="text-[12px] px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                      >
                        {activeEvent.eventName}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ChoiceButton
                    label="Asiste"
                    Icon={Check}
                    active={m.choice === "confirmed"}
                    disabled={formLocked}
                    onClick={() => updateMember(m.guestId, { choice: "confirmed" })}
                  />
                  <ChoiceButton
                    label="No asiste"
                    Icon={X}
                    active={m.choice === "declined"}
                    disabled={formLocked}
                    onClick={() =>
                      updateMember(m.guestId, {
                        choice: "declined",
                        meal: createEmptyAttendeeMeal(1),
                      })
                    }
                  />
                </div>
                {m.choice === "confirmed" && menuEnabled && (
                  <MemAttendeeMealForm
                    title={`Menú de ${m.name}`}
                    catalog={menuCatalog ?? emptyMenuCatalog()}
                    state={m.meal}
                    disabled={formLocked}
                    onChange={(patch) =>
                      setMembersByEvent((prev) => ({
                        ...prev,
                        [activeEvent.weddingEventId]: (prev[activeEvent.weddingEventId] ?? []).map(
                          (row) =>
                            row.guestId === m.guestId ? { ...row, meal: { ...row.meal, ...patch } } : row
                        ),
                      }))
                    }
                  />
                )}
              </div>
            ))}

            {menuEnabled && confirmedCount > 0 && (
              <MemMealOrderReview
                reviewTitle="Resumen del grupo"
                reviewSubtitle={familyGroup.name}
                entries={members
                  .filter((m) => m.choice === "confirmed")
                  .map((m) => ({
                    title: m.name,
                    state: m.meal,
                    catalog: menuCatalog ?? emptyMenuCatalog(),
                  }))}
              />
            )}

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Un mensaje para los novios (opcional)…"
              maxLength={500}
              rows={2}
              disabled={formLocked}
              className="w-full resize-none rounded-2xl px-4 py-3 text-[16px] outline-none"
              style={{
                backgroundColor: "transparent",
                border: "1px solid var(--divider)",
                color: "var(--text)",
                ...sans(),
              }}
            />

            {error && (
              <p className="text-[15px] text-center" style={{ color: "#b4543e", ...sans() }}>
                {error}
              </p>
            )}

            <p className="text-center text-[14px]" style={{ color: "var(--text-muted)", ...sans() }}>
              {confirmedCount} de {members.length} asistirán
              {menuEnabled &&
                vegetarianCount > 0 &&
                ` · ${vegetarianCount} vegetariano${vegetarianCount !== 1 ? "s" : ""}`}
            </p>

            <button
              type="submit"
              disabled={formLocked}
              className="lux-shimmer mx-auto inline-flex items-center gap-2 rounded-full px-10 py-4 text-[13px] tracking-[0.22em] uppercase disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
            >
              {formLocked ? "Enviando…" : `Confirmar ${activeEvent.eventName}`}
            </button>
          </form>
        )}
      </MemFamilyRsvpCard>
    </section>
  );
}

function EventRsvpTabs({
  events,
  activeId,
  onSelect,
  className = "",
}: {
  events: EventGuestRsvpState[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Eventos de boda"
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`}
    >
      {events.map((ev) => {
        const isActive = ev.weddingEventId === activeId;
        const pending = ev.rsvpStatus === "pending";
        return (
          <button
            key={ev.weddingEventId}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onSelect(ev.weddingEventId)}
            className="relative rounded-full px-5 py-2 text-[12px] tracking-[0.18em] uppercase transition-colors"
            style={{
              fontFamily: "var(--font-sans)",
              border: `1px solid ${isActive ? "var(--accent)" : "var(--divider)"}`,
              backgroundColor: isActive ? "var(--accent)" : "transparent",
              color: isActive ? "#FBF8F0" : "var(--text-muted)",
            }}
          >
            {ev.eventName}
            {pending && (
              <span
                className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: "#c9a227" }}
                aria-label="RSVP pendiente"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
