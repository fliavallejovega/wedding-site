"use client";

import { useEffect, useRef, useState } from "react";

interface AudioButtonProps {
  src: string;
  partySrc?: string;
}

const FADE_STEPS = 20;
const FADE_DURATION_MS = 800;

export function AudioButton({ src, partySrc }: AudioButtonProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [partyMode, setPartyMode] = useState(false);

  useEffect(() => {
    const audio = new Audio(src);
    audio.loop = true;
    audioRef.current = audio;
    audio.addEventListener("canplaythrough", () => setReady(true));
    return () => {
      audio.pause();
      audio.src = "";
    };
  }, [src]);

  useEffect(() => {
    if (!partySrc) return;

    const handlePartyMode = () => {
      const audio = audioRef.current;
      if (!audio || !playing) {
        swapToPartySrc();
        return;
      }

      const stepTime = FADE_DURATION_MS / FADE_STEPS;
      const originalVol = audio.volume;
      let step = 0;

      const fadeOut = setInterval(() => {
        step++;
        audio.volume = Math.max(0, originalVol * (1 - step / FADE_STEPS));
        if (step >= FADE_STEPS) {
          clearInterval(fadeOut);
          swapToPartySrc();
          audio.volume = 0;
          audio
            .play()
            .then(() => {
              let step2 = 0;
              const fadeIn = setInterval(() => {
                step2++;
                audio.volume = Math.min(1, step2 / FADE_STEPS);
                if (step2 >= FADE_STEPS) clearInterval(fadeIn);
              }, stepTime);
            })
            .catch(() => {});
        }
      }, stepTime);
    };

    const swapToPartySrc = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.src = partySrc!;
      audio.loop = true;
      audio.load();
      setPartyMode(true);
    };

    window.addEventListener("party-mode", handlePartyMode);
    return () => window.removeEventListener("party-mode", handlePartyMode);
  }, [partySrc, playing]);

  /** Smooth volume fade for play / pause. */
  const fadeTo = (target: number, onDone?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    const stepTime = FADE_DURATION_MS / FADE_STEPS;
    const from = audio.volume;
    let step = 0;
    const id = setInterval(() => {
      step++;
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * (step / FADE_STEPS)));
      if (step >= FADE_STEPS) {
        clearInterval(id);
        onDone?.();
      }
    }, stepTime);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      fadeTo(0, () => audio.pause());
      setPlaying(false);
    } else {
      audio.volume = 0;
      audio
        .play()
        .then(() => {
          setPlaying(true);
          fadeTo(1);
        })
        .catch(() => {});
    }
  };

  if (!src) return null;

  const labelColor = partyMode ? "#E879A6" : "var(--accent)";

  return (
    <div className="fixed bottom-6 left-6 z-50 pb-safe animate-fade-in-delayed">
      <button
        onClick={toggle}
        aria-label={playing ? "Pausar música" : "Reproducir música"}
        disabled={!ready}
        className={[
          "group relative flex items-center gap-3",
          "transition-opacity duration-500",
          !ready && "cursor-wait opacity-50",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* Vinyl disc */}
        <span
          className={`relative block h-12 w-12 rounded-full ${playing ? "vinyl-spin" : ""}`}
          style={{
            background:
              "repeating-radial-gradient(circle at 50% 50%, #131215 0 2px, #1c1a1f 2px 3px)",
            boxShadow:
              "0 6px 20px -6px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.06)",
          }}
        >
          {/* Center label */}
          <span
            className="absolute inset-0 m-auto h-4 w-4 rounded-full"
            style={{ backgroundColor: labelColor }}
          />
          <span
            className="absolute inset-0 m-auto h-1 w-1 rounded-full"
            style={{ backgroundColor: "#131215" }}
          />
          {/* Pause glyph overlay when playing */}
          {playing && (
            <span
              className="absolute inset-0 flex items-center justify-center text-[10px] leading-none text-white/0 transition-colors duration-300 group-hover:text-white/90"
              aria-hidden
            >
              ❚❚
            </span>
          )}
        </span>

        {/* Now-playing label — reveals on hover */}
        <span
          className="max-w-0 overflow-hidden whitespace-nowrap text-[10px] uppercase tracking-[0.35em] opacity-0 transition-all duration-500 group-hover:max-w-[120px] group-hover:opacity-100"
          style={{ color: labelColor, fontFamily: "var(--font-sans)" }}
        >
          {playing ? "Sonando" : "Música"}
        </span>
      </button>
    </div>
  );
}
