"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import { track } from "@/lib/invitation/track-client";

/**
 * Event selector for guests invited to multiple events (UX decision: tabs — see
 * docs/audits/multi-event-architecture.md §10). Each tab's content is rendered
 * on the server and passed as a node; the client only toggles visibility, so the
 * RSVP form state inside each tab is preserved when switching.
 *
 * Tracks a `visit` for whichever event tab is active (gap #8).
 */
export function MultiEventTabs({
  theme,
  guestId,
  tabs,
}: {
  theme: ResolvedTheme;
  guestId: string;
  tabs: { id: string; label: string; node: ReactNode }[];
}) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");

  useEffect(() => {
    if (active) track("visit", active, guestId);
  }, [active, guestId]);

  if (tabs.length === 0) return null;

  return (
    <div className="w-full flex flex-col items-center">
      <div
        role="tablist"
        aria-label="Eventos"
        className="flex flex-wrap items-center justify-center gap-2 px-6 mb-6"
      >
        {tabs.map((t) => {
          const isActive = t.id === active;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActive(t.id)}
              className="rounded-full px-5 py-2 text-xs uppercase tracking-widest transition-colors"
              style={{
                fontFamily: "var(--font-body)",
                border: `1px solid ${theme.divider_color}`,
                backgroundColor: isActive ? theme.accent_color : "transparent",
                color: isActive ? theme.background_color : theme.text_color,
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          hidden={t.id !== active}
          className="w-full flex flex-col items-center"
        >
          {t.node}
        </div>
      ))}
    </div>
  );
}
