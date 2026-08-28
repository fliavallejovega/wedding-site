"use client";

import {
  Play,
  Pause,
  Shuffle,
  SkipBack,
  SkipForward,
  Repeat,
} from "lucide-react";
import { useInvitationAudioOptional } from "@/components/invitations/invitation-audio-context";
import { MemEventTabPanels } from "./mem-event-tab-context";
import { MemLetters, MemLiveLayer, MemLiveSection, MemWords } from "./memories-motion";

type MusicInviteHeaderProps = {
  coupleNames?: string | null;
  kicker?: string | null;
  lede?: string | null;
};

const DEFAULT_NAME_A = "Javier Vallejo";
const DEFAULT_NAME_B = "Bleixen Vega";

/** Separa "Nombre A y Nombre B" / "A & B" en dos líneas para el encabezado. */
function parseCoupleDisplayNames(raw?: string | null): { first: string; second: string } {
  const trimmed = raw?.trim();
  if (!trimmed) return { first: DEFAULT_NAME_A, second: DEFAULT_NAME_B };

  const parts = trimmed.split(/\s*(?:&|\+)\s*|\s+\by\b\s+/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { first: parts[0]!, second: parts.slice(1).join(" y ") };
  }
  return { first: trimmed, second: "" };
}

function MemCoupleInviteHeader({
  coupleNames,
  kicker,
  lede,
}: {
  coupleNames?: string | null;
  kicker: string;
  lede: string;
}) {
  const { first, second } = parseCoupleDisplayNames(coupleNames);
  const showPair = Boolean(second);
  const kickerText = kicker.trim() || "Con todo nuestro cariño";
  const ledeText =
    lede.trim() ||
    "Les invitamos a ser parte de este capítulo tan especial de nuestra historia.";

  return (
    <div className="mem-music-couple relative mb-10">
      <div className="mem-music-couple__shimmer" aria-hidden />

      <MemLetters
        as="p"
        className="mem-music-couple__kicker"
        stagger={18}
        singleLine
      >
        {kickerText}
      </MemLetters>

      <MemWords
        className="mem-music-couple__lede"
        stagger={48}
        preserveLines
      >
        {ledeText}
      </MemWords>

      <div className="mem-parents-flourish" aria-hidden>
        <span className="mem-parents-flourish__line" />
        <span className="mem-parents-flourish__gem">✦</span>
        <span className="mem-parents-flourish__line" />
      </div>

      <div className="mem-music-couple__names">
        <MemLetters
          as="span"
          className="mem-music-couple__name mem-title-glow mem-zoom"
          stagger={32}
          singleLine
        >
          {first}
        </MemLetters>

        {showPair ? (
          <>
            <span className="mem-music-couple__join floaty" aria-hidden>
              y
            </span>
            <MemLetters
              as="span"
              className="mem-music-couple__name mem-title-glow mem-zoom"
              stagger={32}
              singleLine
            >
              {second}
            </MemLetters>
          </>
        ) : null}
      </div>
    </div>
  );
}

function MemEqualizer({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="mem-player-eq mx-auto mb-4 flex h-6 max-w-xs items-end justify-center gap-1" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="mem-player-eq__bar w-1 rounded-full"
          style={{
            backgroundColor: "var(--heading)",
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}

export function MemMusicPlayer({
  coupleNames,
  kicker,
  lede,
  perEventHeaders,
}: MusicInviteHeaderProps & {
  /** Dual-evento: encabezado por pestaña (civil / religiosa). */
  perEventHeaders?: ({ eventId: string } & MusicInviteHeaderProps)[];
}) {
  const audio = useInvitationAudioOptional();

  if (!audio?.hasAny || audio.optOut) return null;

  const {
    userStarted,
    awaitingUnmute,
    paused,
    progress,
    promptText,
    audioError,
    startPlayback,
    togglePause,
    seek,
    setOptOut,
  } = audio;

  const isPlaying = userStarted && !paused;
  const displayPrompt = awaitingUnmute
    ? "Toca la pantalla para activar el sonido"
    : !userStarted && !audioError
      ? "Pulsa play para escuchar nuestra canción"
      : promptText;

  const handlePlay = () => {
    if (!userStarted) {
      void startPlayback();
    } else {
      void togglePause();
    }
  };

  const inviteHeader =
    perEventHeaders && perEventHeaders.length > 1 ? (
      <MemEventTabPanels
        panels={perEventHeaders.map((item) => ({
          eventId: item.eventId,
          node: (
            <MemCoupleInviteHeader
              coupleNames={item.coupleNames}
              kicker={item.kicker ?? ""}
              lede={item.lede ?? ""}
            />
          ),
        }))}
      />
    ) : (
      <MemCoupleInviteHeader
        coupleNames={coupleNames}
        kicker={kicker ?? ""}
        lede={lede ?? ""}
      />
    );

  return (
    <MemLiveSection className="mem-player w-full px-6 py-10 text-center">
      <MemLiveLayer delay={0}>{inviteHeader}</MemLiveLayer>

      <MemLiveLayer delay={80}>
        <MemLetters
          as="p"
          className="mem-player__title mem-title-glow mb-6"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(1.125rem, 4.5vw, 1.3rem)",
            color: "var(--heading)",
            letterSpacing: "0.02em",
          }}
          stagger={26}
        >
          {displayPrompt}
        </MemLetters>
      </MemLiveLayer>

      <MemEqualizer active={isPlaying} />

      <MemLiveLayer delay={120}>
        <div className="mem-player__progress mx-auto mb-6 max-w-xs">
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => seek(Number(e.target.value) / 1000)}
            className="mem-player__track w-full"
            aria-label="Progreso de la canción"
            disabled={!userStarted}
          />
        </div>
      </MemLiveLayer>

      <MemLiveLayer delay={220}>
        <div
          className="mem-player__controls mx-auto flex max-w-xs items-center justify-between"
          style={{ color: "var(--heading)" }}
        >
          <Shuffle className="h-4 w-4 opacity-35" aria-hidden />
          <SkipBack className="h-5 w-5 opacity-35" aria-hidden />

          <button
            type="button"
            onClick={handlePlay}
            className={`mem-player__play flex h-14 w-14 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95 ${!userStarted ? "mem-player-pulse" : ""}`}
            style={{ backgroundColor: "var(--heading)", color: "#FBF8F0" }}
            aria-label={
              !userStarted ? "Reproducir música" : paused ? "Reanudar música" : "Pausar música"
            }
          >
            {!userStarted || paused ? (
              <Play className="h-5 w-5 fill-current ml-0.5" />
            ) : (
              <Pause className="h-5 w-5 fill-current" />
            )}
          </button>

          <SkipForward className="h-5 w-5 opacity-35" aria-hidden />
          <Repeat className="h-4 w-4 opacity-35" aria-hidden />
        </div>
      </MemLiveLayer>

      {audioError ? (
        <p className="mt-4 text-xs text-red-700/80" role="alert">
          {audioError}
        </p>
      ) : null}

      {!userStarted && (
        <MemLiveLayer delay={320}>
          <button
            type="button"
            className="mt-4 text-[12px] tracking-[0.2em] uppercase opacity-50 hover:opacity-80"
            style={{ color: "var(--text-muted)", fontFamily: "var(--font-sans)" }}
            onClick={() => setOptOut(true)}
          >
            Continuar sin música
          </button>
        </MemLiveLayer>
      )}
    </MemLiveSection>
  );
}
