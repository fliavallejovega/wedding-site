"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type MemEventTabContextValue = {
  activeEventId: string;
  setActiveEventId: (id: string) => void;
};

const MemEventTabContext = createContext<MemEventTabContextValue | null>(null);

/**
 * Shared "which ceremony is active" state for guests invited to more than one
 * event. Sections like countdown/date/ceremony/arrival/itinerary each show
 * only the active event's content instead of stacking a copy per event.
 */
export function MemEventTabProvider({
  defaultEventId,
  children,
}: {
  defaultEventId: string;
  children: ReactNode;
}) {
  const [activeEventId, setActiveEventId] = useState(defaultEventId);
  return (
    <MemEventTabContext.Provider value={{ activeEventId, setActiveEventId }}>
      {children}
    </MemEventTabContext.Provider>
  );
}

function useMemEventTab(): MemEventTabContextValue {
  const ctx = useContext(MemEventTabContext);
  if (!ctx) throw new Error("useMemEventTab must be used within MemEventTabProvider");
  return ctx;
}

/** Single pill switcher shown once, right before the first per-event section. */
export function MemEventTabSwitcher({
  events,
}: {
  events: { weddingEventId: string; eventName: string }[];
}) {
  const { activeEventId, setActiveEventId } = useMemEventTab();
  if (events.length <= 1) return null;

  return (
    <div
      role="tablist"
      aria-label="Eventos de boda"
      className="flex flex-wrap items-center justify-center gap-2 px-6 pb-2 pt-6"
    >
      {events.map((ev) => {
        const isActive = ev.weddingEventId === activeEventId;
        return (
          <button
            key={ev.weddingEventId}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => setActiveEventId(ev.weddingEventId)}
            className="rounded-full px-5 py-2 text-[12px] tracking-[0.18em] uppercase transition-colors"
            style={{
              fontFamily: "var(--font-sans)",
              border: `1px solid ${isActive ? "var(--accent)" : "var(--divider)"}`,
              backgroundColor: isActive ? "var(--accent)" : "transparent",
              color: isActive ? "#FBF8F0" : "var(--text-muted)",
            }}
          >
            {ev.eventName}
          </button>
        );
      })}
    </div>
  );
}

/** Renders every event's pre-built node, hiding all but the active one (preserves any inner state). */
export function MemEventTabPanels({
  panels,
}: {
  panels: { eventId: string; node: ReactNode }[];
}) {
  const { activeEventId } = useMemEventTab();
  return (
    <>
      {panels.map((p) => (
        <div key={p.eventId} hidden={p.eventId !== activeEventId}>
          {p.node}
        </div>
      ))}
    </>
  );
}
