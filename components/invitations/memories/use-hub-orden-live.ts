"use client";

import { useEffect, useState } from "react";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import { resolveHubOrdenPanelLive } from "@/lib/guest-hub/hub-orden";

const ONE_HOUR_MS = 60 * 60 * 1000;

function tickIntervalMs(live: boolean, countdownTargetMs: number | null, now: number): number {
  if (live) return 30_000;
  if (countdownTargetMs == null) return 30_000;
  const remaining = countdownTargetMs - now;
  if (remaining > 0 && remaining < ONE_HOUR_MS) return 1_000;
  return 30_000;
}

/**
 * Mismo criterio de "en vivo" que usa el tab Orden (wedding_date + ceremony_time,
 * con override de force-live / prueba programada del admin). Se reutiliza para
 * gatear cualquier otra sección del hub que deba abrirse en el mismo momento
 * (ej. Bingo), incluido el botón de prueba.
 */
export function useHubOrdenLive(
  content: InvitationContent,
  hubOrdenForceLive: boolean,
  hubOrdenScheduledTest: HubOrdenScheduledTestState
): { live: boolean; countdownTargetMs: number | null } {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timeoutId: number;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      const { live, countdownTargetMs } = resolveHubOrdenPanelLive(
        content.wedding_date,
        content.ceremony_time,
        hubOrdenForceLive,
        hubOrdenScheduledTest,
        current
      );
      timeoutId = window.setTimeout(tick, tickIntervalMs(live, countdownTargetMs, current));
    };
    tick();
    return () => window.clearTimeout(timeoutId);
  }, [content, hubOrdenForceLive, hubOrdenScheduledTest]);

  return resolveHubOrdenPanelLive(
    content.wedding_date,
    content.ceremony_time,
    hubOrdenForceLive,
    hubOrdenScheduledTest,
    now
  );
}
