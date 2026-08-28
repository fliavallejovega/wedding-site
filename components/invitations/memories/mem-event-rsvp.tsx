"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X, Plus, Minus, Heart, ArrowRight, type LucideIcon } from "lucide-react";
import { useReveal } from "@/hooks/use-reveal";
import { KenBurnsCarousel } from "./memories-sections";
import { MemLetters, MemWords } from "./memories-motion";
import {
  MemRsvpSuccessScreen,
  playMemRsvpSuccessFlow,
  type MemRsvpSuccessPhase,
} from "./mem-rsvp-success";
import { submitEventRsvpAction } from "@/modules/guest/actions/rsvp";
import { submitFamilyEventRsvpAction } from "@/modules/guest/actions/family-rsvp";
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
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";
import { resolveFamilyMembersForEventRsvp } from "@/lib/family-groups/resolve-family-event-members";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

function serif(size: string, weight = 400): React.CSSProperties {
  return { fontFamily: "var(--font-display)", fontWeight: weight, fontSize: size, color: "var(--heading)" };
}
function sans(): React.CSSProperties {
  return { fontFamily: "var(--font-sans)" };
}

type RsvpChoice = "confirmed" | "declined";

type MemEventRsvpProps = {
  event: EventGuestRsvpState;
  guestId: string;
  images?: string[];
  deadline?: string;
  menuCatalog?: WeddingMenuCatalog;
  mealChoicesByGuestId?: Record<string, GuestMealChoiceRow[]>;
  menuEnabled?: boolean;
  isPrimaryEvent?: boolean;
  primaryEventId?: string | null;
  showPartyToggle?: boolean;
  familyGroup?: FamilyGroupRsvp | null;
  successRedirectTo?: string;
  successConfirmedMessage?: string;
  successDeclinedMessage?: string;
};

export function MemEventRsvp({
  event,
  guestId,
  familyGroup = null,
  images = [],
  deadline,
  menuCatalog,
  mealChoicesByGuestId = {},
  menuEnabled = true,
  isPrimaryEvent = false,
  primaryEventId = null,
  showPartyToggle = false,
  successRedirectTo,
  successConfirmedMessage,
  successDeclinedMessage,
}: MemEventRsvpProps) {
  const showMenu = menuEnabled && isPrimaryEvent;
  const catalog = menuCatalog ?? emptyMenuCatalog();

  if (familyGroup && familyGroup.members.length > 1 && familyGroup.isPrimaryViewer) {
    return (
      <MemFamilyEventRsvp
        event={event}
        familyGroup={familyGroup}
        images={images}
        deadline={deadline}
        menuCatalog={catalog}
        mealChoicesByGuestId={mealChoicesByGuestId}
        menuEnabled={showMenu}
        isPrimaryEvent={isPrimaryEvent}
        primaryEventId={primaryEventId ?? (isPrimaryEvent ? event.weddingEventId : null)}
        successRedirectTo={successRedirectTo}
        successConfirmedMessage={successConfirmedMessage}
        successDeclinedMessage={successDeclinedMessage}
      />
    );
  }

  const rsvpDeadline = deadline?.trim() || "1 de julio de 2026";
  const router = useRouter();
  const ref = useReveal();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [successPhase, setSuccessPhase] = useState<MemRsvpSuccessPhase>("idle");

  const initial: RsvpChoice | null =
    event.rsvpStatus === "confirmed" || event.rsvpStatus === "declined"
      ? event.rsvpStatus
      : null;
  const [choice, setChoice] = useState<RsvpChoice | null>(initial);
  const [attendees, setAttendees] = useState(event.numberOfAttendees || 1);
  const [notes, setNotes] = useState(event.confirmationNotes ?? "");
  const [attendsParty, setAttendsParty] = useState<boolean | null>(event.attendsParty);

  const existingMealRows = (mealChoicesByGuestId[guestId] ?? []).filter(
    (r) => !r.wedding_event_id || r.wedding_event_id === event.weddingEventId
  );
  const [attendeeMeals, setAttendeeMeals] = useState<AttendeeMealState[]>(() =>
    initAttendeeMealsFromRows(attendees > 0 ? attendees : 1, existingMealRows)
  );

  const maxAttendees = event.maxAttendees;
  const hasResponded = initial !== null;
  const [editing, setEditing] = useState(!hasResponded);

  function syncAttendeeCount(next: number) {
    setAttendeeMeals((prev) => {
      const fromDb = initAttendeeMealsFromRows(next, existingMealRows);
      return fromDb.map((slot, i) => {
        const keep = prev[i];
        if (keep && i < next && isAttendeeMealComplete(keep)) {
          return { ...keep, attendee_slot: i + 1 };
        }
        return slot;
      });
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice) return;
    if (choice === "confirmed" && showMenu) {
      for (let i = 0; i < attendees; i++) {
        if (!isAttendeeMealComplete(attendeeMeals[i])) {
          setError(`Completa el menú del asistente ${i + 1}.`);
          return;
        }
      }
    }
    setError(null);
    const fd = new FormData();
    fd.set("wedding_event_id", event.weddingEventId);
    fd.set("invitation_status", choice);
    fd.set("number_of_attendees", String(choice === "confirmed" ? attendees : 0));
    fd.set("confirmation_notes", notes);
    fd.set("menu_enabled", showMenu ? "true" : "false");
    if (isPrimaryEvent) {
      fd.set("attends_party", attendsParty === null ? "" : attendsParty ? "yes" : "no");
    }
    if (choice === "confirmed" && showMenu) {
      const payloads = attendeeMeals
        .slice(0, attendees)
        .map(mealStateToPayload)
        .filter((p): p is NonNullable<typeof p> => p !== null);
      fd.set("meal_choices", JSON.stringify(payloads));
      fd.set(
        "vegetarian_attendees",
        String(payloads.filter((p) => p.is_vegetarian).length)
      );
    }
    const currentChoice = choice;

    startTransition(async () => {
      const startedAt = Date.now();
      setSuccessPhase("submitting");
      const res = await submitEventRsvpAction(fd);
      if (res && "error" in res) {
        setError(res.error);
        setSuccessPhase("idle");
        return;
      }

      await playMemRsvpSuccessFlow({
        startedAt,
        variant: currentChoice,
        setPhase: setSuccessPhase,
        onConfirmedNavigate: () => {
          if (successRedirectTo) router.push(successRedirectTo);
          else router.refresh();
        },
        onDeclinedComplete: () => setDone(true),
      });
    });
  }

  const showSuccessOverlay = successPhase !== "idle";
  const formLocked = isPending || showSuccessOverlay;
  const showStepper = choice === "confirmed" && maxAttendees > 1;
  const showMeals = choice === "confirmed" && showMenu;

  if (hasResponded && !editing && successPhase === "idle" && !showSuccessOverlay) {
    return (
      <section ref={ref} className="w-full px-5 py-12 text-center">
        <ReadOnlyEventRsvp
          eventName={event.eventName}
          status={event.rsvpStatus}
          attendees={event.numberOfAttendees}
          onEdit={() => setEditing(true)}
        />
      </section>
    );
  }

  return (
    <section ref={ref} className="w-full px-3 py-12 text-center">
      <RsvpCardShell images={images} eventName={event.eventName} deadline={rsvpDeadline}>
        {showSuccessOverlay ? (
          <MemRsvpSuccessScreen
            phase={successPhase === "submitting" ? "submitting" : "success"}
            variant={choice === "declined" ? "declined" : "confirmed"}
            message={choice === "declined" ? successDeclinedMessage : successConfirmedMessage}
          />
        ) : done ? (
          <ReadOnlyEventRsvp
            eventName={event.eventName}
            status={choice ?? "pending"}
            attendees={choice === "confirmed" ? attendees : 0}
            onEdit={() => setEditing(true)}
          />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5">
            <ChoiceGrid
              choice={choice}
              formLocked={formLocked}
              onConfirm={() => {
                setChoice("confirmed");
                if (attendees < 1) setAttendees(1);
              }}
              onDecline={() => {
                setChoice("declined");
                setAttendees(0);
              }}
            />
            <AttendeeStepper
              show={showStepper}
              attendees={attendees}
              maxAttendees={maxAttendees}
              formLocked={formLocked}
              onChange={(next) => {
                setAttendees(next);
                syncAttendeeCount(next);
              }}
            />
            <PartyToggle
              show={choice === "confirmed" && isPrimaryEvent && showPartyToggle}
              attendsParty={attendsParty}
              onChange={setAttendsParty}
            />
            {showMeals && (
              <div className="space-y-3">
                {attendeeMeals.slice(0, attendees).map((meal, idx) => (
                  <MemAttendeeMealForm
                    key={idx}
                    title={attendees === 1 ? "Tu menú" : `Asistente ${idx + 1}`}
                    catalog={catalog}
                    state={meal}
                    disabled={formLocked}
                    onChange={(patch) =>
                      setAttendeeMeals((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
                      )
                    }
                  />
                ))}
              </div>
            )}
            <NotesField notes={notes} choice={choice} formLocked={formLocked} onChange={setNotes} />
            {error && <p className="text-[15px]" style={{ color: "#b4543e", ...sans() }}>{error}</p>}
            <SubmitButton
              choice={choice}
              formLocked={formLocked}
              isPending={isPending}
              hasResponded={hasResponded}
            />
          </form>
        )}
      </RsvpCardShell>
    </section>
  );
}

function MemFamilyEventRsvp({
  event,
  familyGroup,
  images = [],
  deadline,
  menuCatalog,
  mealChoicesByGuestId = {},
  menuEnabled = true,
  isPrimaryEvent = false,
  primaryEventId = null,
  successRedirectTo,
  successConfirmedMessage,
  successDeclinedMessage,
}: Omit<MemEventRsvpProps, "guestId"> & { familyGroup: FamilyGroupRsvp }) {
  const rsvpDeadline = deadline?.trim() || "1 de julio de 2026";
  const router = useRouter();
  const ref = useReveal();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [successPhase, setSuccessPhase] = useState<MemRsvpSuccessPhase>("idle");
  const [notes, setNotes] = useState("");

  type MemberState = {
    guestId: string;
    name: string;
    choice: RsvpChoice | null;
    meal: AttendeeMealState;
  };

  const [members, setMembers] = useState<MemberState[]>(() =>
    resolveFamilyMembersForEventRsvp(
      familyGroup,
      event.weddingEventId,
      primaryEventId ?? (isPrimaryEvent ? event.weddingEventId : null)
    ).map((m) => {
      const access = m.eventAccess.find((e) => e.weddingEventId === event.weddingEventId);
      const initialChoice: RsvpChoice | null =
        access?.rsvpStatus === "confirmed" || access?.rsvpStatus === "declined"
          ? access.rsvpStatus
          : null;
      const rows = (mealChoicesByGuestId[m.id] ?? []).filter(
        (r) => !r.wedding_event_id || r.wedding_event_id === event.weddingEventId
      );
      return {
        guestId: m.id,
        name: m.name,
        choice: initialChoice,
        meal: rows[0]
          ? initAttendeeMealsFromRows(1, rows)[0]
          : createEmptyAttendeeMeal(1),
      };
    })
  );

  const allResponded = members.every(
    (m) => m.choice === "confirmed" || m.choice === "declined"
  );
  const confirmedCount = members.filter((m) => m.choice === "confirmed").length;
  const [editing, setEditing] = useState(!allResponded);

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
    fd.set("wedding_event_id", event.weddingEventId);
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
          if (successRedirectTo) router.push(successRedirectTo);
          else router.refresh();
        },
        onDeclinedComplete: () => setDone(true),
      });
    });
  }

  const showSuccessOverlay = successPhase !== "idle";
  const formLocked = isPending || showSuccessOverlay;

  if (allResponded && !editing && successPhase === "idle") {
    return (
      <section ref={ref} className="w-full px-5 py-12 text-center">
        <ReadOnlyEventRsvp
          eventName={event.eventName}
          status={confirmedCount > 0 ? "confirmed" : "declined"}
          attendees={confirmedCount}
          familyName={familyGroup.name}
          onEdit={() => setEditing(true)}
        />
      </section>
    );
  }

  return (
    <section ref={ref} className="w-full px-3 py-12 text-center">
      <RsvpCardShell images={images} eventName={event.eventName} deadline={rsvpDeadline} familyName={familyGroup.name}>
        {showSuccessOverlay ? (
          <MemRsvpSuccessScreen
            phase={successPhase === "submitting" ? "submitting" : "success"}
            variant={confirmedCount > 0 ? "confirmed" : "declined"}
            message={confirmedCount > 0 ? successConfirmedMessage : successDeclinedMessage}
          />
        ) : done ? (
          <ReadOnlyEventRsvp
            eventName={event.eventName}
            status={confirmedCount > 0 ? "confirmed" : "declined"}
            attendees={confirmedCount}
            familyName={familyGroup.name}
            onEdit={() => setEditing(true)}
          />
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4 text-left">
            {members.map((m) => (
              <div key={m.guestId} className="rounded-2xl px-4 py-3.5 space-y-3" style={{ border: "1px solid var(--divider)" }}>
                <p className="text-[16px] font-medium" style={{ ...sans(), color: "var(--text)" }}>{m.name}</p>
                <div className="grid grid-cols-2 gap-2">
                  <ChoiceButton label="Asiste" Icon={Check} active={m.choice === "confirmed"} onClick={() => setMembers((prev) => prev.map((row) => row.guestId === m.guestId ? { ...row, choice: "confirmed" } : row))} />
                  <ChoiceButton label="No asiste" Icon={X} active={m.choice === "declined"} onClick={() => setMembers((prev) => prev.map((row) => row.guestId === m.guestId ? { ...row, choice: "declined", meal: createEmptyAttendeeMeal(1) } : row))} />
                </div>
                {m.choice === "confirmed" && menuEnabled && (
                  <MemAttendeeMealForm
                    title={`Menú de ${m.name}`}
                    catalog={menuCatalog ?? emptyMenuCatalog()}
                    state={m.meal}
                    disabled={formLocked}
                    onChange={(patch) =>
                      setMembers((prev) =>
                        prev.map((row) =>
                          row.guestId === m.guestId ? { ...row, meal: { ...row.meal, ...patch } } : row
                        )
                      )
                    }
                  />
                )}
              </div>
            ))}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Un mensaje para los novios (opcional)…"
              maxLength={500}
              rows={2}
              disabled={formLocked}
              className="w-full resize-none rounded-2xl px-4 py-3 text-[16px] outline-none"
              style={{ backgroundColor: "transparent", border: "1px solid var(--divider)", color: "var(--text)", ...sans() }}
            />
            {error && <p className="text-[15px] text-center" style={{ color: "#b4543e", ...sans() }}>{error}</p>}
            <button
              type="submit"
              disabled={formLocked}
              className="lux-shimmer mx-auto inline-flex items-center gap-2 rounded-full px-10 py-4 text-[13px] tracking-[0.22em] uppercase disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
            >
              {formLocked ? "Enviando…" : `Confirmar ${event.eventName}`}
            </button>
          </form>
        )}
      </RsvpCardShell>
    </section>
  );
}

function RsvpCardShell({
  images,
  eventName,
  deadline,
  familyName,
  children,
}: {
  images: string[];
  eventName: string;
  deadline: string;
  familyName?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="mx-auto w-full rounded-[28px] px-5 py-8 sm:px-8"
      style={{
        backgroundColor: "var(--surface)",
        border: "1px solid var(--accent-soft)",
        boxShadow: "0 24px 70px -28px rgba(60,55,40,0.45)",
      }}
    >
      <div className="mb-5 flex justify-center">
        {images.length ? (
          <span className="relative block h-[72px] w-[72px] overflow-hidden rounded-full">
            <KenBurnsCarousel images={images} seed={2} />
          </span>
        ) : (
          <Heart size={26} style={{ color: "var(--accent)" }} />
        )}
      </div>
      <MemLetters as="p" className="mb-2 text-[14px] tracking-[0.28em] uppercase" style={{ ...sans(), color: "var(--accent)" }} stagger={22}>
        {`RSVP · ${eventName}`}
      </MemLetters>
      <MemLetters as="h3" className="mem-zoom mb-3" style={serif("clamp(1.65rem, 5.5vw, 2.15rem)", 600)} stagger={30}>
        {familyName ?? "¿Nos acompañarás?"}
      </MemLetters>
      <MemWords className="mx-auto mb-8 max-w-xs text-[16px] leading-relaxed" style={{ fontFamily: "var(--font-display)", color: "var(--text-muted)" }} stagger={45}>
        {`Confirma antes del ${deadline}.`}
      </MemWords>
      {children}
    </div>
  );
}

function ReadOnlyEventRsvp({
  eventName,
  status,
  attendees,
  familyName,
  onEdit,
}: {
  eventName: string;
  status: string;
  attendees: number;
  familyName?: string;
  onEdit: () => void;
}) {
  const label =
    status === "confirmed"
      ? familyName
        ? `${familyName}: confirmado para ${eventName}`
        : `Confirmaste asistencia a ${eventName}`
      : `Declinaste ${eventName}`;

  return (
    <div className="flex flex-col items-center mem-card-in">
      <p style={serif("clamp(1.4rem, 4.5vw, 1.9rem)", 500)}>{label}</p>
      {status === "confirmed" && attendees > 0 && (
        <p className="mt-2 text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}>
          {attendees === 1 ? "1 asistente" : `${attendees} asistentes`}
        </p>
      )}
      <button
        type="button"
        onClick={onEdit}
        className="mt-6 text-[13px] tracking-[0.18em] uppercase underline-offset-4"
        style={{ ...sans(), color: "var(--accent)" }}
      >
        Cambiar respuesta
      </button>
    </div>
  );
}

function ChoiceGrid({
  choice,
  formLocked,
  onConfirm,
  onDecline,
}: {
  choice: RsvpChoice | null;
  formLocked: boolean;
  onConfirm: () => void;
  onDecline: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <ChoiceButton label="Sí, asistiré" Icon={Check} active={choice === "confirmed"} onClick={onConfirm} />
      <ChoiceButton label="No podré ir" Icon={X} active={choice === "declined"} onClick={onDecline} />
    </div>
  );
}

function AttendeeStepper({
  show,
  attendees,
  maxAttendees,
  formLocked,
  onChange,
}: {
  show: boolean;
  attendees: number;
  maxAttendees: number;
  formLocked: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: show ? 120 : 0, opacity: show ? 1 : 0 }}>
      <div className="flex items-center justify-between rounded-2xl px-5 py-4" style={{ border: "1px solid var(--divider)" }}>
        <span style={{ ...sans(), color: "var(--text)" }}>¿Cuántos asistirán?</span>
        <div className="flex items-center gap-3">
          <StepBtn Icon={Minus} disabled={attendees <= 1 || formLocked} onClick={() => onChange(Math.max(1, attendees - 1))} />
          <span style={serif("1.4rem", 500)}>{attendees}</span>
          <StepBtn Icon={Plus} disabled={attendees >= maxAttendees || formLocked} onClick={() => onChange(Math.min(maxAttendees, attendees + 1))} />
        </div>
      </div>
    </div>
  );
}

function NotesField({
  notes,
  choice,
  formLocked,
  onChange,
}: {
  notes: string;
  choice: RsvpChoice | null;
  formLocked: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: choice ? 140 : 0, opacity: choice ? 1 : 0 }}>
      <textarea
        value={notes}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Un mensaje para los novios (opcional)…"
        maxLength={500}
        rows={3}
        disabled={formLocked}
        className="w-full resize-none rounded-2xl px-4 py-3 text-[16px] outline-none"
        style={{ backgroundColor: "transparent", border: "1px solid var(--divider)", color: "var(--text)", ...sans() }}
      />
    </div>
  );
}

function SubmitButton({
  choice,
  formLocked,
  isPending,
  hasResponded,
}: {
  choice: RsvpChoice | null;
  formLocked: boolean;
  isPending: boolean;
  hasResponded: boolean;
}) {
  return (
    <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: choice ? 90 : 0, opacity: choice ? 1 : 0 }}>
      <button
        type="submit"
        disabled={formLocked}
        className="lux-shimmer mx-auto mt-1 inline-flex items-center gap-2 rounded-full px-10 py-4 text-[15px] tracking-[0.18em] uppercase disabled:opacity-50"
        style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
      >
        {formLocked ? "Enviando…" : hasResponded ? "Actualizar respuesta" : "Confirmar asistencia"}
        {!isPending && <ArrowRight size={15} />}
      </button>
    </div>
  );
}

function ChoiceButton({ label, Icon, active, onClick }: { label: string; Icon: LucideIcon; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px]"
      style={{
        border: `1px solid ${active ? "var(--accent)" : "var(--divider)"}`,
        backgroundColor: active ? "var(--accent)" : "transparent",
        color: active ? "#FBF8F0" : "var(--text-muted)",
        ...sans(),
      }}
    >
      <Icon size={12} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function PartyToggle({
  show,
  attendsParty,
  onChange,
}: {
  show: boolean;
  attendsParty: boolean | null;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: show ? 120 : 0, opacity: show ? 1 : 0 }}>
      <div className="rounded-2xl px-5 py-4 text-left" style={{ border: "1px solid var(--divider)" }}>
        <p className="mb-2.5 text-[14px]" style={{ ...sans(), color: "var(--text)" }}>
          ¿Asistirás también a la fiesta?
        </p>
        <div className="grid grid-cols-2 gap-2">
          <ChoiceButton label="Sí, voy" Icon={Check} active={attendsParty === true} onClick={() => onChange(true)} />
          <ChoiceButton label="No" Icon={X} active={attendsParty === false} onClick={() => onChange(false)} />
        </div>
      </div>
    </div>
  );
}

function StepBtn({ Icon, disabled, onClick }: { Icon: LucideIcon; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-30"
      style={{ border: "1px solid var(--accent)", color: "var(--accent)" }}
    >
      <Icon size={15} />
    </button>
  );
}
