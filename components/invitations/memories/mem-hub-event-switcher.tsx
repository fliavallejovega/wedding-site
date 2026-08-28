"use client";

import { cn } from "@/lib/utils";
import type { GuestHubEventScope } from "@/lib/wedding-events/resolve-hub-events";

type Props = {
  events: GuestHubEventScope[];
  activeEventId: string;
  onChange: (eventId: string) => void;
  className?: string;
};

export function MemHubEventSwitcher({ events, activeEventId, onChange, className }: Props) {
  if (events.length <= 1) return null;

  return (
    <div className={cn("mem-hub-event-switch", className)} role="tablist" aria-label="Evento De Boda">
      {events.map((event) => {
        const active = event.weddingEventId === activeEventId;
        return (
          <button
            key={event.weddingEventId}
            type="button"
            role="tab"
            aria-selected={active}
            className={cn("mem-hub-event-switch__btn", active && "mem-hub-event-switch__btn--active")}
            onClick={() => onChange(event.weddingEventId)}
          >
            {event.eventName}
          </button>
        );
      })}
    </div>
  );
}
