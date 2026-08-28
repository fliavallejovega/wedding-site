"use client";

import type { ResolvedTheme } from "@/lib/theme/resolve";
import { useInvitationAudio } from "./invitation-audio-context";

interface AudioExperienceProps {
  theme: ResolvedTheme;
}

export function AudioExperience({ theme }: AudioExperienceProps) {
  const {
    hasAny,
    optOut,
    setOptOut,
    userStarted,
    paused,
    partyVisible,
    audioError,
    promptText,
    promptOn,
    trackTitle,
    startPlayback,
    togglePause,
  } = useInvitationAudio();

  const isMemories = theme.preset === "memories";

  if (!hasAny || optOut) return null;
  if (isMemories) return null;

  if (!userStarted && !promptOn) {
    return (
      <div className="fixed bottom-24 right-6 z-[55] pb-safe flex flex-col items-end gap-2 max-w-[220px]">
        <p
          className="text-[10px] text-right leading-relaxed"
          style={{ color: theme.heading_color }}
        >
          {promptText}
        </p>
        <button
          type="button"
          onClick={() => void startPlayback()}
          className="px-5 py-3 text-[10px] font-semibold tracking-[0.25em] uppercase rounded-sm shadow-md"
          style={{
            backgroundColor: theme.accent_color,
            color: theme.background_color,
          }}
        >
          Activar música
        </button>
        <button
          type="button"
          className="text-[9px] tracking-widest uppercase opacity-60 hover:opacity-100"
          style={{ color: theme.text_color }}
          onClick={() => setOptOut(true)}
        >
          Sin música
        </button>
        {audioError ? (
          <p
            className="text-[10px] text-right leading-snug max-w-[220px] rounded px-2 py-1.5 bg-red-950/40 text-red-100 border border-red-800/50"
            role="alert"
          >
            {audioError}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {!userStarted && promptOn && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-8 py-10"
          style={{
            background: `linear-gradient(145deg, ${theme.background_color}f2, ${theme.heading_color}dd)`,
            backdropFilter: "blur(6px)",
          }}
        >
          <p
            className="text-center text-sm sm:text-base tracking-wide max-w-md mb-8"
            style={{
              color: theme.text_color,
              fontFamily: "var(--font-heading)",
            }}
          >
            {promptText}
          </p>
          <button
            type="button"
            onClick={() => void startPlayback()}
            className="px-10 py-4 text-xs font-semibold tracking-[0.35em] uppercase rounded-sm shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98]"
            style={{
              backgroundColor: theme.accent_color,
              color: theme.background_color,
              fontFamily: "var(--font-body)",
            }}
          >
            Activar música
          </button>
          <button
            type="button"
            className="mt-8 text-[10px] tracking-[0.25em] uppercase opacity-60 hover:opacity-100"
            style={{ color: theme.text_color }}
            onClick={() => setOptOut(true)}
          >
            Continuar sin música
          </button>
          {audioError ? (
            <p
              className="mt-6 text-xs text-center max-w-md text-red-100 bg-red-950/35 border border-red-800/40 rounded-lg px-4 py-3"
              role="alert"
            >
              {audioError}
            </p>
          ) : null}
        </div>
      )}

      {userStarted && !optOut && (
        <div className="fixed bottom-6 right-6 z-[55] pb-safe">
          <div
            className="group flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1 backdrop-blur-sm shadow-lg transition-all"
            style={{
              backgroundColor: partyVisible
                ? "rgba(212,48,107,0.92)"
                : "rgba(255,255,255,0.88)",
              color: partyVisible ? "#fff" : theme.heading_color,
            }}
          >
            {!paused && (
              <span className="flex items-end gap-[3px] h-4" aria-hidden>
                <span className="eq-bar" />
                <span className="eq-bar" style={{ animationDelay: "0.18s" }} />
                <span className="eq-bar" style={{ animationDelay: "0.36s" }} />
              </span>
            )}

            <span className="overflow-hidden whitespace-nowrap max-w-0 group-hover:max-w-[150px] transition-[max-width] duration-500 text-[11px] tracking-wide">
              {trackTitle}
            </span>

            <button
              type="button"
              onClick={() => void togglePause()}
              aria-label={paused ? "Reanudar música" : "Pausar música"}
              className="w-11 h-11 rounded-full flex items-center justify-center text-base shrink-0 transition-transform hover:scale-110"
              style={{
                backgroundColor: partyVisible
                  ? "rgba(255,255,255,0.18)"
                  : "color-mix(in srgb, currentColor 10%, transparent)",
                color: "currentColor",
              }}
            >
              {paused ? "▶" : "▐▐"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
