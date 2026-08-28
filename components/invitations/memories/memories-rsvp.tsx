"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  X,
  Plus,
  Minus,
  Heart,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { useReveal } from "@/hooks/use-reveal";
import { KenBurnsCarousel } from "./memories-sections";
import { MemLetters, MemWords } from "./memories-motion";
import { MemFamilyRsvpCard, ChoiceButton, serif, sans } from "./mem-rsvp-card";
import {
  MemRsvpSuccessScreen,
  playMemRsvpSuccessFlow,
  type MemRsvpSuccessPhase,
} from "./mem-rsvp-success";
import { submitRsvpAction } from "@/modules/guest/actions/rsvp";
import { submitFamilyRsvpAction } from "@/modules/guest/actions/family-rsvp";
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
import type { GuestRsvpState } from "@/types/database";
import type { FamilyGroupRsvp } from "@/lib/family-groups/types";

type RsvpChoice = "confirmed" | "declined";

type MemberRsvpState = {
  guestId: string;
  name: string;
  isPrimary: boolean;
  choice: RsvpChoice | null;
  meal: AttendeeMealState;
  eventAccess: { eventName: string; invited: boolean }[];
};

function mealRowToState(row: GuestMealChoiceRow): AttendeeMealState {
  return initAttendeeMealsFromRows(1, [row])[0];
}

function MemFamilyRsvp({
  familyGroup,
  images = [],
  deadline,
  menuCatalog,
  mealChoicesByGuestId = {},
  menuEnabled = true,
  successRedirectTo,
  successConfirmedMessage,
  successDeclinedMessage,
}: {
  familyGroup: FamilyGroupRsvp;
  images?: string[];
  deadline?: string;
  menuCatalog: WeddingMenuCatalog;
  mealChoicesByGuestId?: Record<string, GuestMealChoiceRow[]>;
  menuEnabled?: boolean;
  successRedirectTo?: string;
  successConfirmedMessage?: string;
  successDeclinedMessage?: string;
}) {
  const router = useRouter();
  const rsvpDeadline = deadline?.trim() || "1 de julio de 2026";
  const ref = useReveal();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [successPhase, setSuccessPhase] = useState<MemRsvpSuccessPhase>("idle");
  const [notes, setNotes] = useState("");

  const [members, setMembers] = useState<MemberRsvpState[]>(() =>
    familyGroup.members.map((m) => {
      const hasInvitedEvent = m.eventAccess.some((e) => e.invited);
      const initialChoice: RsvpChoice | null =
        hasInvitedEvent &&
        (m.invitationStatus === "confirmed" || m.invitationStatus === "declined")
          ? m.invitationStatus
          : null;
      return {
        guestId: m.id,
        name: m.name,
        isPrimary: m.isPrimary,
        choice: initialChoice,
        meal:
          (mealChoicesByGuestId[m.id] ?? [])[0]
            ? mealRowToState((mealChoicesByGuestId[m.id] ?? [])[0])
            : createEmptyAttendeeMeal(1),
        eventAccess: m.eventAccess.map((e) => ({
          eventName: e.eventName,
          invited: e.invited,
        })),
      };
    })
  );

  const invitedMembers = members.filter((m) => m.eventAccess.some((e) => e.invited));
  const confirmedCount = invitedMembers.filter((m) => m.choice === "confirmed").length;
  const vegetarianCount = invitedMembers.filter((m) => {
    if (m.choice !== "confirmed") return false;
    const payload = mealStateToPayload(m.meal);
    return payload?.is_vegetarian === true;
  }).length;

  function updateMember(guestId: string, patch: Partial<MemberRsvpState>) {
    setMembers((prev) =>
      prev.map((m) => (m.guestId === guestId ? { ...m, ...patch } : m))
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = invitedMembers.map((m) => {
      if (!m.choice) {
        throw new Error(`Confirma la asistencia de ${m.name}.`);
      }
      if (m.choice === "confirmed" && menuEnabled && !isAttendeeMealComplete(m.meal)) {
        throw new Error(`Completa el menú de ${m.name}.`);
      }
      const mealPayload = mealStateToPayload(m.meal);
      return {
        guestId: m.guestId,
        invitation_status: m.choice,
        is_vegetarian: mealPayload?.is_vegetarian ?? null,
        entrada_diet: mealPayload?.entrada_diet,
        entrada_option: mealPayload?.entrada_option,
        principal_diet: mealPayload?.principal_diet,
        principal_option: mealPayload?.principal_option,
        postre_diet: mealPayload?.postre_diet,
        postre_option: mealPayload?.postre_option,
      };
    });

    try {
      for (const m of invitedMembers) {
        if (!m.choice) {
          setError(`Confirma la asistencia de ${m.name}.`);
          return;
        }
        if (m.choice === "confirmed" && menuEnabled && !isAttendeeMealComplete(m.meal)) {
          setError(`Completa el menú de ${m.name}.`);
          return;
        }
      }
    } catch {
      return;
    }

    const fd = new FormData();
    fd.set("members", JSON.stringify(payload));
    fd.set("confirmation_notes", notes);
    fd.set("menu_enabled", menuEnabled ? "true" : "false");

    startTransition(async () => {
      const startedAt = Date.now();
      setSuccessPhase("submitting");
      const res = await submitFamilyRsvpAction(fd);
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

  return (
    <section ref={ref} className="group w-full px-5 py-16 text-center">
      <MemFamilyRsvpCard title={familyGroup.name} deadline={rsvpDeadline}>
        {showSuccessOverlay ? (
          <MemRsvpSuccessScreen
            phase={successPhase === "submitting" ? "submitting" : "success"}
            variant={confirmedCount > 0 ? "confirmed" : "declined"}
            message={
              confirmedCount > 0 ? successConfirmedMessage : successDeclinedMessage
            }
          />
        ) : done ? (
          <div className="flex flex-col items-center mem-card-in">
            <MemLetters as="p" style={serif("clamp(1.55rem, 5vw, 2.05rem)", 500)} stagger={28}>
              ¡Gracias por confirmar!
            </MemLetters>
            <p className="mt-2 text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}>
              {confirmedCount} de {invitedMembers.length} asistirán
              {vegetarianCount > 0 && ` · ${vegetarianCount} vegetariano${vegetarianCount !== 1 ? "s" : ""}`}
            </p>
            <button
              type="button"
              onClick={() => setDone(false)}
              className="mt-6 text-[13px] tracking-[0.18em] uppercase underline-offset-4"
              style={{ ...sans(), color: "var(--accent)" }}
            >
              Cambiar respuesta
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4 text-left">
            {invitedMembers.map((m) => (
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
                    {m.eventAccess.some((e) => e.invited) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.eventAccess
                          .filter((e) => e.invited)
                          .map((e) => (
                            <span
                              key={e.eventName}
                              className="text-[12px] px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: "var(--accent-soft)",
                                color: "var(--accent)",
                              }}
                            >
                              {e.eventName}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ChoiceButton
                    label="Asiste"
                    Icon={Check}
                    active={m.choice === "confirmed"}
                    onClick={() => updateMember(m.guestId, { choice: "confirmed" })}
                  />
                  <ChoiceButton
                    label="No asiste"
                    Icon={X}
                    active={m.choice === "declined"}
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
                    catalog={menuCatalog}
                    state={m.meal}
                    disabled={formLocked}
                    onChange={(patch) =>
                      setMembers((prev) =>
                        prev.map((row) =>
                          row.guestId === m.guestId
                            ? { ...row, meal: { ...row.meal, ...patch } }
                            : row
                        )
                      )
                    }
                  />
                )}
              </div>
            ))}

            {menuEnabled && confirmedCount > 0 && (
              <MemMealOrderReview
                reviewTitle="Resumen del grupo"
                reviewSubtitle={familyGroup.name}
                entries={invitedMembers
                  .filter((m) => m.choice === "confirmed")
                  .map((m) => ({
                    title: m.name,
                    state: m.meal,
                    catalog: menuCatalog,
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
              style={{ backgroundColor: "transparent", border: "1px solid var(--divider)", color: "var(--text)", ...sans() }}
            />

            {error && <p className="text-[15px] text-center" style={{ color: "#b4543e", ...sans() }}>{error}</p>}

            <p className="text-center text-[14px]" style={{ color: "var(--text-muted)", ...sans() }}>
              {confirmedCount} de {invitedMembers.length} asistirán
              {menuEnabled && vegetarianCount > 0 && ` · ${vegetarianCount} vegetariano${vegetarianCount !== 1 ? "s" : ""}`}
            </p>

            <button
              type="submit"
              disabled={formLocked}
              className="lux-shimmer mx-auto inline-flex items-center gap-2 rounded-full px-10 py-4 text-[13px] tracking-[0.22em] uppercase disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
            >
              {formLocked ? "Enviando…" : "Confirmar grupo"}
            </button>
          </form>
        )}
      </MemFamilyRsvpCard>
    </section>
  );
}

export function MemRsvp({
  guestRsvp,
  familyGroup = null,
  images = [],
  deadline,
  menuCatalog,
  mealChoicesByGuestId = {},
  menuEnabled = true,
  successRedirectTo,
  successConfirmedMessage,
  successDeclinedMessage,
}: {
  guestRsvp: GuestRsvpState | null;
  familyGroup?: FamilyGroupRsvp | null;
  images?: string[];
  deadline?: string;
  menuCatalog?: WeddingMenuCatalog;
  mealChoicesByGuestId?: Record<string, GuestMealChoiceRow[]>;
  menuEnabled?: boolean;
  successRedirectTo?: string;
  successConfirmedMessage?: string;
  successDeclinedMessage?: string;
}) {
  const catalog = menuCatalog ?? emptyMenuCatalog();

  if (familyGroup && familyGroup.members.length > 1 && familyGroup.isPrimaryViewer) {
    return (
      <MemFamilyRsvp
        familyGroup={familyGroup}
        images={images}
        deadline={deadline}
        menuCatalog={catalog}
        mealChoicesByGuestId={mealChoicesByGuestId}
        menuEnabled={menuEnabled}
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
    guestRsvp?.invitation_status === "confirmed" || guestRsvp?.invitation_status === "declined"
      ? (guestRsvp.invitation_status as RsvpChoice)
      : null;
  const [choice, setChoice] = useState<RsvpChoice | null>(initial);
  const [attendees, setAttendees] = useState(guestRsvp?.number_of_attendees ?? 1);
  const [notes, setNotes] = useState(guestRsvp?.confirmation_notes ?? "");

  const existingMealRows = guestRsvp?.id ? (mealChoicesByGuestId[guestRsvp.id] ?? []) : [];
  const [attendeeMeals, setAttendeeMeals] = useState<AttendeeMealState[]>(() =>
    initAttendeeMealsFromRows(
      guestRsvp?.number_of_attendees && guestRsvp.number_of_attendees > 0
        ? guestRsvp.number_of_attendees
        : 1,
      existingMealRows
    )
  );

  const maxAttendees = guestRsvp?.max_attendees ?? 1;
  const hasResponded = initial !== null;

  function syncAttendeeCount(next: number) {
    setAttendeeMeals((prev) => {
      const fromDb = initAttendeeMealsFromRows(next, existingMealRows);
      return fromDb.map((slot, i) => {
        const keep = prev[i];
        if (keep && i < next && isAttendeeMealComplete(keep)) {
          return { ...keep, attendee_slot: i + 1 };
        }
        if (keep && i < next && (keep.entrada || keep.principal || keep.postre)) {
          return { ...keep, attendee_slot: i + 1 };
        }
        return slot;
      });
    });
  }

  function computeVegetarianAttendees(): number {
    return attendeeMeals
      .map(mealStateToPayload)
      .filter((p): p is NonNullable<typeof p> => p !== null)
      .filter((p) => p.is_vegetarian).length;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice) return;
    if (choice === "confirmed" && menuEnabled) {
      for (let i = 0; i < attendees; i++) {
        if (!isAttendeeMealComplete(attendeeMeals[i])) {
          setError(`Completa el menú del asistente ${i + 1}.`);
          return;
        }
      }
    }
    setError(null);
    const fd = new FormData();
    fd.set("invitation_status", choice);
    fd.set("number_of_attendees", String(choice === "confirmed" ? attendees : 0));
    fd.set(
      "vegetarian_attendees",
      String(choice === "confirmed" ? computeVegetarianAttendees() : 0)
    );
    fd.set("menu_enabled", menuEnabled ? "true" : "false");
    if (choice === "confirmed" && menuEnabled) {
      const payloads = attendeeMeals
        .slice(0, attendees)
        .map(mealStateToPayload)
        .filter((p): p is NonNullable<typeof p> => p !== null);
      fd.set("meal_choices", JSON.stringify(payloads));
    }
    fd.set("confirmation_notes", notes);
    const currentChoice = choice;
    startTransition(async () => {
      const startedAt = Date.now();
      setSuccessPhase("submitting");
      const res = await submitRsvpAction(fd);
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
  const showMeals = choice === "confirmed" && menuEnabled;

  return (
    <section ref={ref} className="group w-full px-3 py-12 text-center">
      {/* Tarjeta elevada (premium) */}
      <div
        className="mx-auto w-full rounded-[28px] px-5 py-8 sm:px-8"
        data-reveal-scale
        style={{
          backgroundColor: "var(--surface)",
          border: "1px solid var(--accent-soft)",
          boxShadow: "0 24px 70px -28px rgba(60,55,40,0.45)",
        }}
      >
        {/* Avatar circular de la pareja (reactivo) en vez del corazón básico */}
        <div className="mb-5 flex justify-center" data-reveal-scale>
          <span className="group/av relative inline-flex h-24 w-24 items-center justify-center">
            {/* Anillo que respira */}
            <span className="glow-pulse absolute inset-0 rounded-full" style={{ border: "1.5px solid var(--accent)", opacity: 0.6 }} aria-hidden />
            <span className="absolute inset-[6px] rounded-full" style={{ border: "1px solid var(--accent-soft)" }} aria-hidden />
            {images.length ? (
              <span className="floaty relative block h-[72px] w-[72px] overflow-hidden rounded-full transition-transform duration-500 group-hover/av:scale-105">
                <KenBurnsCarousel images={images} seed={2} />
              </span>
            ) : (
              <span className="heart-beat flex h-[72px] w-[72px] items-center justify-center rounded-full" style={{ backgroundColor: "var(--accent-soft)" }}>
                <Heart size={26} strokeWidth={1.4} style={{ color: "var(--accent)" }} aria-hidden />
              </span>
            )}
            {/* Mini-corazón que late, superpuesto */}
            <span className="heart-beat absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm" style={{ backgroundColor: "var(--accent)" }} aria-hidden>
              <Heart size={13} fill="#FBF8F0" strokeWidth={0} style={{ color: "#FBF8F0" }} />
            </span>
          </span>
        </div>

        <MemLetters
          as="p"
          className="mb-2 text-[14px] tracking-[0.28em] uppercase"
          style={{ ...sans(), color: "var(--accent)" }}
          stagger={22}
        >
          Confirmación de asistencia
        </MemLetters>
        <MemLetters
          as="h3"
          className="mem-zoom mem-title-glow mb-3"
          style={serif("clamp(2rem, 7vw, 2.75rem)", 600)}
          stagger={30}
        >
          ¿Nos acompañarás?
        </MemLetters>
        <MemWords
          className="mx-auto mb-8 text-[16px] leading-relaxed"
          style={{ fontFamily: "var(--font-display)", color: "var(--text-muted)" }}
          stagger={45}
        >
          {`Agradecemos que confirmes tu asistencia antes del ${rsvpDeadline}.`}
        </MemWords>

        {showSuccessOverlay ? (
          <MemRsvpSuccessScreen
            phase={successPhase === "submitting" ? "submitting" : "success"}
            variant={choice === "declined" ? "declined" : "confirmed"}
            message={
              choice === "declined" ? successDeclinedMessage : successConfirmedMessage
            }
          />
        ) : done ? (
          <div className="relative flex flex-col items-center mem-card-in">
            {/* Corazones flotantes (celebración) */}
            {choice === "confirmed" && (
              <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center gap-8" aria-hidden>
                {[0, 0.6, 1.2].map((d, i) => (
                  <span key={i} className="mem-float-heart" style={{ animationDelay: `${d}s`, marginTop: i === 1 ? -6 : 6 }}>
                    <Heart size={14 + i * 2} fill="var(--accent)" strokeWidth={0} style={{ color: "var(--accent)", opacity: 0.7 }} />
                  </span>
                ))}
              </div>
            )}
            <svg className="mb-4 h-16 w-16" viewBox="0 0 52 52" fill="none" aria-hidden>
              <circle cx="26" cy="26" r="24" stroke="var(--accent)" strokeWidth="1.5" opacity="0.3" />
              <circle cx="26" cy="26" r="24" stroke="var(--accent)" strokeWidth="2"
                style={{ strokeDasharray: 151, strokeDashoffset: 151, animation: "drawCheck 0.9s cubic-bezier(0.16,1,0.3,1) forwards" }} />
              <path d="M16 27 L23 34 L37 19" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
                style={{ strokeDasharray: 40, strokeDashoffset: 40, animation: "drawCheck 0.5s cubic-bezier(0.16,1,0.3,1) 0.5s forwards" }} />
            </svg>
            <MemLetters as="p" style={serif("clamp(1.65rem, 5.5vw, 2.25rem)", 500)} stagger={28}>
              {choice === "confirmed" ? "¡Te esperamos!" : "Gracias por avisar"}
            </MemLetters>
            {choice === "confirmed" && attendees > 0 && (
              <p className="mt-2 text-[16px]" style={{ fontFamily: "var(--font-display)", color: "var(--text)" }}>
                {attendees === 1 ? "1 asistente confirmado." : `${attendees} asistentes confirmados.`}
                {menuEnabled && computeVegetarianAttendees() > 0 && (
                  <>
                    {" "}
                    {computeVegetarianAttendees() === 1
                      ? "1 vegetariano."
                      : `${computeVegetarianAttendees()} vegetarianos.`}
                  </>
                )}
              </p>
            )}
            <button
              type="button"
              onClick={() => setDone(false)}
              className="mt-6 text-[13px] tracking-[0.18em] uppercase underline-offset-4 transition-opacity hover:opacity-70"
              style={{ ...sans(), color: "var(--accent)" }}
            >
              Cambiar respuesta
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-2">
              <ChoiceButton
                label="Sí, asistiré"
                Icon={Check}
                active={choice === "confirmed"}
                onClick={() => { setChoice("confirmed"); if (attendees < 1) setAttendees(1); }}
              />
              <ChoiceButton
                label="No podré ir"
                Icon={X}
                active={choice === "declined"}
                onClick={() => {
                  setChoice("declined");
                  setAttendees(0);
                }}
              />
            </div>

            {/* Stepper de asistentes */}
            <div
              className="overflow-hidden transition-all duration-500 ease-out"
              style={{ maxHeight: showStepper ? 120 : 0, opacity: showStepper ? 1 : 0 }}
              aria-hidden={!showStepper}
            >
              <div className="flex items-center justify-between rounded-2xl px-5 py-4" style={{ border: "1px solid var(--divider)" }}>
                <span className="text-[17px]" style={{ ...sans(), color: "var(--text)" }}>¿Cuántos asistirán?</span>
                <div className="flex items-center gap-3">
                  <StepBtn Icon={Minus} disabled={attendees <= 1 || formLocked} onClick={() => {
                    const next = Math.max(1, attendees - 1);
                    setAttendees(next);
                    syncAttendeeCount(next);
                  }} />
                  <span key={attendees} className="mem-pop min-w-[1.5rem] text-center tabular-nums" style={serif("1.4rem", 500)}>{attendees}</span>
                  <StepBtn Icon={Plus} disabled={attendees >= maxAttendees || formLocked} onClick={() => {
                    const next = Math.min(maxAttendees, attendees + 1);
                    setAttendees(next);
                    syncAttendeeCount(next);
                  }} />
                </div>
              </div>
            </div>

            {/* Menú por asistente */}
            <div
              className="overflow-hidden transition-all duration-500 ease-out"
              style={{ maxHeight: showMeals ? 2400 : 0, opacity: showMeals ? 1 : 0 }}
              aria-hidden={!showMeals}
            >
              <div className="space-y-3">
                {attendeeMeals.slice(0, attendees).map((meal, idx) => (
                  <MemAttendeeMealForm
                    key={idx}
                    title={attendees === 1 ? "Tu menú" : `Asistente ${idx + 1}${idx === 0 ? " (tú)" : ""}`}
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

                <MemMealOrderReview
                  entries={attendeeMeals.slice(0, attendees).map((meal, idx) => ({
                    title:
                      attendees === 1
                        ? "Tu pedido"
                        : `Asistente ${idx + 1}${idx === 0 ? " (tú)" : ""}`,
                    state: meal,
                    catalog,
                  }))}
                />
              </div>
            </div>

            {/* Notas — se despliega suave al elegir */}
            <div
              className="overflow-hidden transition-all duration-500 ease-out"
              style={{ maxHeight: choice ? 140 : 0, opacity: choice ? 1 : 0 }}
              aria-hidden={!choice}
            >
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Un mensaje para los novios (opcional)…"
                maxLength={500}
                rows={3}
                disabled={formLocked}
                className="w-full resize-none rounded-2xl px-4 py-3 text-[16px] outline-none transition-colors duration-300 focus:border-[color:var(--accent)]"
                style={{ backgroundColor: "transparent", border: "1px solid var(--divider)", color: "var(--text)", ...sans() }}
              />
            </div>

            {error && <p className="text-[15px]" style={{ color: "#b4543e", ...sans() }}>{error}</p>}

            {/* Botón premium: shimmer al hover + glow continuo + flecha que avanza */}
            <div
              className="overflow-hidden transition-all duration-500 ease-out"
              style={{ maxHeight: choice ? 90 : 0, opacity: choice ? 1 : 0 }}
              aria-hidden={!choice}
            >
              <button
                type="submit"
                disabled={formLocked}
                className="lux-shimmer glow-pulse group/btn mx-auto mt-1 inline-flex items-center gap-2 rounded-full px-10 py-4 text-[15px] leading-none tracking-[0.18em] uppercase transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl disabled:opacity-50"
                style={{ backgroundColor: "var(--accent)", color: "#FBF8F0", ...sans() }}
              >
                {formLocked ? "Enviando…" : hasResponded ? "Actualizar respuesta" : "Confirmar asistencia"}
                {!isPending && <ArrowRight size={15} strokeWidth={2} className="transition-transform duration-300 group-hover/btn:translate-x-1" />}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

function StepBtn({ Icon, disabled, onClick }: { Icon: LucideIcon; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 hover:scale-105 disabled:opacity-30"
      style={{ border: "1px solid var(--accent)", color: "var(--accent)" }}
    >
      <Icon size={15} strokeWidth={2} />
    </button>
  );
}
