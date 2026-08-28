"use client";

import { MemCountdown } from "./memories-sections";

interface Props {
  weddingDate: string;
  ceremonyTime?: string;
}

export function LandingCountdown({ weddingDate, ceremonyTime }: Props) {
  return (
    <MemCountdown
      weddingDate={weddingDate}
      ceremonyTime={ceremonyTime}
      variant="landing"
      alwaysActive
    />
  );
}
