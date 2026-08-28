"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { InvitationContent } from "@/modules/invitation/queries";

function describeMediaError(el: HTMLAudioElement): string {
  const err = el.error;
  if (!err) return "";
  switch (err.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return "La carga del audio se interrumpió.";
    case MediaError.MEDIA_ERR_NETWORK:
      return "Error de red al obtener el audio (404, 403 o CORS). Si el archivo está en Cloudflare R2: Bucket → Settings → CORS: permite el origen de tu app (p. ej. http://localhost:3000 y tu dominio de producción), métodos GET y HEAD.";
    case MediaError.MEDIA_ERR_DECODE:
      return "No se pudo decodificar el archivo (¿archivo corrupto?).";
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return "El navegador no admite esta URL o formato.";
    default:
      return `Error de medios (código ${err.code}).`;
  }
}

function waitForPlayable(el: HTMLAudioElement, timeoutMs: number): Promise<void> {
  if (el.error) {
    return Promise.reject(new Error(describeMediaError(el)));
  }
  if (el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => {
      cleanup();
      reject(
        new Error(
          el.error
            ? describeMediaError(el)
            : "El audio no terminó de cargar a tiempo. Revisa la URL y la red."
        )
      );
    }, timeoutMs);
    const cleanup = () => {
      window.clearTimeout(t);
      el.removeEventListener("canplay", onReady);
      el.removeEventListener("error", onErr);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error(describeMediaError(el) || "Error al cargar el audio."));
    };
    el.addEventListener("canplay", onReady, { once: true });
    el.addEventListener("error", onErr, { once: true });
  });
}

async function playWhenReady(el: HTMLAudioElement, muted = false) {
  el.muted = muted;
  try {
    await el.play();
    return;
  } catch (err) {
    const name = err instanceof DOMException ? err.name : "";
    if (name === "NotAllowedError") throw err;
    if (name === "NotSupportedError") {
      throw new Error(
        el.error ? describeMediaError(el) : "El navegador no puede reproducir este audio."
      );
    }
  }
  await waitForPlayable(el, 15000);
  try {
    await el.play();
  } catch {
    throw new Error(el.error ? describeMediaError(el) : "No se pudo iniciar la reproducción.");
  }
}

function isPartySectionOverlappingViewport(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return r.bottom > 2 && r.top < vh - 2;
}

function getActiveElement(
  activeTarget: "main" | "party",
  mainEl: HTMLAudioElement | null,
  partyEl: HTMLAudioElement | null
): HTMLAudioElement | null {
  if (activeTarget === "party" && partyEl) return partyEl;
  if (mainEl) return mainEl;
  return partyEl;
}

export interface InvitationAudioContextValue {
  hasAny: boolean;
  hasMain: boolean;
  hasParty: boolean;
  optOut: boolean;
  setOptOut: (v: boolean) => void;
  userStarted: boolean;
  awaitingUnmute: boolean;
  paused: boolean;
  partyVisible: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  progress: number;
  promptText: string;
  promptOn: boolean;
  trackTitle: string;
  startPlayback: () => Promise<void>;
  togglePause: () => Promise<void>;
  seek: (ratio: number) => void;
}

const InvitationAudioContext = createContext<InvitationAudioContextValue | null>(null);

export function useInvitationAudio(): InvitationAudioContextValue {
  const ctx = useContext(InvitationAudioContext);
  if (!ctx) {
    throw new Error("useInvitationAudio debe usarse dentro de InvitationAudioProvider");
  }
  return ctx;
}

export function useInvitationAudioOptional(): InvitationAudioContextValue | null {
  return useContext(InvitationAudioContext);
}

interface ProviderProps {
  content: InvitationContent;
  partyAudioZone: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  autoplayMemories?: boolean;
  children: ReactNode;
}

export function InvitationAudioProvider({
  content,
  partyAudioZone,
  containerRef,
  autoplayMemories = false,
  children,
}: ProviderProps) {
  const mainUrl = (content.audio_url ?? "").trim();
  const partyUrl = (content.reception_audio_url ?? "").trim();
  const hasMain = !!mainUrl && content.main_audio_enabled;
  const hasParty = !!partyUrl && content.party_audio_enabled;
  const hasAny = hasMain || hasParty;

  const fadeMs = Math.max(300, Math.min(8000, content.audio_fade_duration_ms));
  const vMain = Math.max(0.05, content.audio_start_volume);
  const vParty = Math.max(0.05, content.audio_party_volume);

  const mainRef = useRef<HTMLAudioElement | null>(null);
  const partyRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeTargetRef = useRef<"main" | "party">("main");

  const [optOut, setOptOut] = useState(false);
  const [userStarted, setUserStarted] = useState(false);
  const [awaitingUnmute, setAwaitingUnmute] = useState(false);
  const [paused, setPaused] = useState(false);
  const [partyVisible, setPartyVisible] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const pausedRef = useRef(false);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const stopRaf = () => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useLayoutEffect(() => {
    const configure = (a: HTMLAudioElement) => {
      a.loop = true;
      a.preload = "auto";
      if ("playsInline" in a) {
        (a as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      }
    };

    if (mainUrl) {
      if (!mainRef.current) {
        const a = new Audio(mainUrl);
        configure(a);
        mainRef.current = a;
      } else {
        mainRef.current.src = mainUrl;
        configure(mainRef.current);
        mainRef.current.load();
      }
    } else {
      mainRef.current?.pause();
      mainRef.current = null;
    }
    if (partyUrl) {
      if (!partyRef.current) {
        const a = new Audio(partyUrl);
        configure(a);
        partyRef.current = a;
      } else {
        partyRef.current.src = partyUrl;
        configure(partyRef.current);
        partyRef.current.load();
      }
    } else {
      partyRef.current?.pause();
      partyRef.current = null;
    }
    return () => {
      stopRaf();
      mainRef.current?.pause();
      partyRef.current?.pause();
    };
  }, [mainUrl, partyUrl]);

  const crossfadeTo = useCallback(
    (target: "main" | "party") => {
      activeTargetRef.current = target;
      const mainEl = mainRef.current;
      const partyEl = partyRef.current;
      const m0 = mainEl?.volume ?? 0;
      const p0 = partyEl?.volume ?? 0;

      let m1 = 0;
      let p1 = 0;

      if (target === "main") {
        if (hasMain) {
          m1 = vMain;
          p1 = 0;
        } else if (hasParty) {
          m1 = 0;
          p1 = vMain;
        }
      } else if (hasParty) {
        m1 = 0;
        p1 = vParty;
      } else if (content.party_audio_missing_behavior === "keep_main") {
        m1 = hasMain ? vMain : 0;
      }

      stopRaf();

      const needMain =
        !!mainEl && (Math.max(m0, m1) > 0.001 || Math.abs(m1 - m0) > 0.001);
      const needParty =
        !!partyEl && (Math.max(p0, p1) > 0.001 || Math.abs(p1 - p0) > 0.001);
      if (needMain && mainEl) void mainEl.play().catch(() => {});
      if (needParty && partyEl) void partyEl.play().catch(() => {});

      const t0 = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / fadeMs);
        const mv = m0 + (m1 - m0) * t;
        const pv = p0 + (p1 - p0) * t;
        if (mainEl) mainEl.volume = Math.max(0, Math.min(1, mv));
        if (partyEl) partyEl.volume = Math.max(0, Math.min(1, pv));
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          if (mainEl) {
            if (m1 === 0) {
              mainEl.pause();
              mainEl.currentTime = 0;
            } else if (mainEl.paused && !pausedRef.current) {
              void mainEl.play().catch(() => {});
            }
          }
          if (partyEl) {
            if (p1 === 0) {
              partyEl.pause();
              partyEl.currentTime = 0;
            } else if (partyEl.paused && !pausedRef.current) {
              void partyEl.play().catch(() => {});
            }
          }
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [content.party_audio_missing_behavior, fadeMs, hasMain, hasParty, vMain, vParty]
  );

  useEffect(() => {
    if (!partyAudioZone || !containerRef.current || optOut) return;
    const section = containerRef.current.querySelector('[data-audio-zone="party"]');
    if (!(section instanceof HTMLElement)) return;

    let scheduled = false;
    const flush = () => {
      scheduled = false;
      setPartyVisible(isPartySectionOverlappingViewport(section));
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(flush);
    };

    flush();
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [partyAudioZone, containerRef, optOut, mainUrl, partyUrl]);

  useEffect(() => {
    if (!userStarted || paused || optOut) return;
    if (!partyAudioZone) return;
    crossfadeTo(partyVisible ? "party" : "main");
  }, [partyVisible, userStarted, paused, optOut, partyAudioZone, crossfadeTo]);

  useEffect(() => {
    if (!userStarted || optOut || paused) return;

    const syncProgress = () => {
      const el = getActiveElement(
        activeTargetRef.current,
        mainRef.current,
        partyRef.current
      );
      if (!el) return;
      setCurrentTime(el.currentTime);
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
    };

    const onTimeUpdate = () => syncProgress();
    const onLoaded = () => syncProgress();

    const mainEl = mainRef.current;
    const partyEl = partyRef.current;
    mainEl?.addEventListener("timeupdate", onTimeUpdate);
    partyEl?.addEventListener("timeupdate", onTimeUpdate);
    mainEl?.addEventListener("loadedmetadata", onLoaded);
    partyEl?.addEventListener("loadedmetadata", onLoaded);
    syncProgress();

    const id = window.setInterval(syncProgress, 500);
    return () => {
      window.clearInterval(id);
      mainEl?.removeEventListener("timeupdate", onTimeUpdate);
      partyEl?.removeEventListener("timeupdate", onTimeUpdate);
      mainEl?.removeEventListener("loadedmetadata", onLoaded);
      partyEl?.removeEventListener("loadedmetadata", onLoaded);
    };
  }, [userStarted, optOut, paused, partyVisible]);

  const startPlayback = useCallback(async (options?: { mutedAutoplay?: boolean }) => {
    const mutedAutoplay = options?.mutedAutoplay ?? false;
    setAudioError(null);
    pausedRef.current = false;
    setPaused(false);
    await new Promise<void>((r) => {
      requestAnimationFrame(() => r());
    });

    const goParty = partyAudioZone && partyVisible && hasParty;
    activeTargetRef.current = goParty ? "party" : "main";
    let mainEl = mainRef.current;
    let partyEl = partyRef.current;

    if ((hasMain && !mainEl) || (hasParty && !partyEl)) {
      await new Promise<void>((r) => {
        requestAnimationFrame(() => r());
      });
      mainEl = mainRef.current;
      partyEl = partyRef.current;
    }

    try {
      if (hasMain && !mainEl) {
        throw new Error(
          "El reproductor aún no está listo. Vuelve a pulsar play en un segundo."
        );
      }
      if (hasParty && !partyEl && !(hasMain && mainEl)) {
        throw new Error(
          "El reproductor aún no está listo. Vuelve a pulsar play en un segundo."
        );
      }

      let didPlay = false;

      if (hasMain && mainEl) {
        mainEl.volume = goParty ? 0 : vMain;
        await playWhenReady(mainEl, mutedAutoplay);
        didPlay = true;
      }
      if (hasParty && partyEl) {
        if (hasMain) {
          partyEl.volume = goParty ? vParty : 0;
          if (goParty) {
            await playWhenReady(partyEl, mutedAutoplay);
            didPlay = true;
          }
        } else {
          const atPartySection = partyAudioZone && goParty;
          partyEl.volume = atPartySection ? vParty : vMain;
          await playWhenReady(partyEl, mutedAutoplay);
          didPlay = true;
        }
      }

      if (!didPlay) {
        throw new Error("No hay ninguna pista de audio activa para reproducir.");
      }

      setUserStarted(true);
      setAwaitingUnmute(mutedAutoplay);
      if (!partyAudioZone) {
        if (hasMain && mainEl) {
          mainEl.volume = vMain;
        } else if (!hasMain && hasParty && partyEl) {
          partyEl.volume = vMain;
        }
      }
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" && mutedAutoplay) {
        return;
      }
      if (name === "NotAllowedError" && !mutedAutoplay) {
        setAudioError(
          "El navegador bloqueó el audio. Toca otra vez play o revisa permisos del sitio."
        );
      } else if (err instanceof Error && err.message) {
        setAudioError(err.message);
      } else {
        setAudioError(
          "No se pudo iniciar el audio. Comprueba la URL del archivo, la conexión o el volumen del dispositivo."
        );
      }
    }
  }, [hasMain, hasParty, partyAudioZone, partyVisible, vMain, vParty]);

  const unmutePlayback = useCallback(() => {
    const mainEl = mainRef.current;
    const partyEl = partyRef.current;
    if (mainEl) mainEl.muted = false;
    if (partyEl) partyEl.muted = false;
    setAwaitingUnmute(false);
  }, []);

  useEffect(() => {
    if (!autoplayMemories || !hasAny || optOut || userStarted) return;

    let cancelled = false;
    const run = async () => {
      await new Promise<void>((r) => {
        requestAnimationFrame(() => r());
      });
      if (cancelled) return;
      await startPlayback({ mutedAutoplay: true });
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [autoplayMemories, hasAny, optOut, userStarted, startPlayback, mainUrl, partyUrl]);

  useEffect(() => {
    if (!awaitingUnmute) return;

    const onInteract = () => {
      unmutePlayback();
    };

    document.addEventListener("pointerdown", onInteract, { once: true });
    document.addEventListener("touchstart", onInteract, { once: true, passive: true });
    return () => {
      document.removeEventListener("pointerdown", onInteract);
      document.removeEventListener("touchstart", onInteract);
    };
  }, [awaitingUnmute, unmutePlayback]);

  const togglePause = useCallback(async () => {
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    const mainEl = mainRef.current;
    const partyEl = partyRef.current;
    if (nextPaused) {
      mainEl?.pause();
      partyEl?.pause();
      stopRaf();
    } else {
      try {
        if (activeTargetRef.current === "party" && hasParty && partyEl) {
          await partyEl.play();
        } else if (hasMain && mainEl) {
          await mainEl.play();
        } else if (hasParty && partyEl) {
          await partyEl.play();
        }
        if (partyAudioZone) {
          crossfadeTo(activeTargetRef.current);
        }
      } catch {
        /* */
      }
    }
  }, [paused, hasMain, hasParty, partyAudioZone, crossfadeTo]);

  const seek = useCallback((ratio: number) => {
    const el = getActiveElement(
      activeTargetRef.current,
      mainRef.current,
      partyRef.current
    );
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    el.currentTime = clamped * el.duration;
    setCurrentTime(el.currentTime);
    setDuration(el.duration);
  }, []);

  const promptOn = content.audio_volume_prompt_enabled !== false;
  const promptText =
    content.audio_volume_prompt_text || "Dale play a nuestra canción";
  const trackTitle =
    (partyVisible ? content.party_audio_title : content.main_audio_title) ||
    (paused ? "Pausada" : "Música activada");
  const progress = duration > 0 ? currentTime / duration : 0;

  const value: InvitationAudioContextValue = {
    hasAny,
    hasMain,
    hasParty,
    optOut,
    setOptOut,
    userStarted,
    awaitingUnmute,
    paused,
    partyVisible,
    audioError,
    currentTime,
    duration,
    progress,
    promptText,
    promptOn,
    trackTitle,
    startPlayback,
    togglePause,
    seek,
  };

  return (
    <InvitationAudioContext.Provider value={value}>
      {children}
    </InvitationAudioContext.Provider>
  );
}
