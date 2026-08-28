"use client";

import { useRef, type ReactNode } from "react";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import { InvitationAudioProvider } from "./invitation-audio-context";
import { AudioExperience } from "./audio-experience";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  partyAudioZone: boolean;
  children: ReactNode;
}

export function InvitationAudioRoot({
  content,
  theme,
  partyAudioZone,
  children,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <InvitationAudioProvider
      content={content}
      partyAudioZone={partyAudioZone}
      containerRef={containerRef}
      autoplayMemories={theme.preset === "memories"}
    >
      <AudioExperience theme={theme} />
      <div ref={containerRef} className="w-full">
        {children}
      </div>
    </InvitationAudioProvider>
  );
}
