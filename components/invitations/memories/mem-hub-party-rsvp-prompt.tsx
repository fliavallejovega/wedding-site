"use client";

import { useState } from "react";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { HubGuestScope } from "@/lib/guest-hub/hub-guest-scope";
import { MemPartyToggle } from "./mem-party-toggle";

type Props = {
  hubGuestScope: HubGuestScope;
  eventRsvps: EventGuestRsvpState[];
  guestRsvp: GuestRsvpState;
};

export function MemHubPartyRsvpPrompt({ hubGuestScope, eventRsvps, guestRsvp }: Props) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !hubGuestScope.partyRsvpPending || !hubGuestScope.primaryEventId) {
    return null;
  }

  const religious = eventRsvps.find((e) => e.weddingEventId === hubGuestScope.primaryEventId);
  const initialAttendsParty = religious?.attendsParty ?? guestRsvp.attends_party;

  return (
    <div
      className="mem-hub-party-rsvp border-b px-4 py-5 text-center"
      style={{ borderColor: "var(--divider)", backgroundColor: "color-mix(in srgb, var(--accent) 6%, var(--surface))" }}
      role="region"
      aria-label="Confirmación de asistencia a la fiesta"
    >
      <p
        className="text-[12px] tracking-[0.22em] uppercase"
        style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}
      >
        Fiesta privada
      </p>
      <p
        className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed"
        style={{ fontFamily: "var(--font-body)", color: "var(--heading)" }}
      >
        Nos falta saber si asistirás a la fiesta después de la ceremonia religiosa.
      </p>
      <MemPartyToggle
        initialAttendsParty={initialAttendsParty}
        onAnswered={() => setDismissed(true)}
      />
    </div>
  );
}
