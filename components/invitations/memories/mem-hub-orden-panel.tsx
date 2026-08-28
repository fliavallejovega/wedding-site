"use client";

import type { InvitationContent } from "@/modules/invitation/queries";
import type { GuestHubDayTimelineEvent } from "@/modules/guest/queries/guest-hub-timeline";
import type { HubOrdenScheduledTestState } from "@/lib/guest-hub/hub-orden-scheduled-test";
import { useHubOrdenLive } from "./use-hub-orden-live";
import { MemCountdown } from "./mem-countdown";
import { MemHubDayTimeline } from "./mem-hub-day-timeline";

type Props = {
  content: InvitationContent;
  dayTimeline: GuestHubDayTimelineEvent[];
  hubOrdenForceLive: boolean;
  hubOrdenScheduledTest: HubOrdenScheduledTestState;
};

export function MemHubOrdenPanel({
  content,
  dayTimeline,
  hubOrdenForceLive,
  hubOrdenScheduledTest,
}: Props) {
  const { live, countdownTargetMs } = useHubOrdenLive(
    content,
    hubOrdenForceLive,
    hubOrdenScheduledTest
  );

  if (live) {
    return <MemHubDayTimeline events={dayTimeline} />;
  }

  return (
    <MemCountdown
      content={content}
      alwaysActive
      variant="hub"
      {...(countdownTargetMs != null ? { targetTimestampMs: countdownTargetMs } : {})}
    />
  );
}
