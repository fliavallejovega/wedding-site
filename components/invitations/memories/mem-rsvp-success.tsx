"use client";

import Image from "next/image";
import { MemWords } from "./memories-motion";

const LOGO_SRC = "/logo-boda-monogram.svg";

const DEFAULT_CONFIRMED =
  "¡Gracias por confirmar! En un momento te llevaremos a tu aplicación, donde podrás ver tu mesa y los detalles de la boda.";

const DEFAULT_DECLINED = "Gracias por avisarnos. Hemos registrado tu respuesta.";

export const MEMORIES_RSVP_SUCCESS_CONFIRMED_DEFAULT = DEFAULT_CONFIRMED;
export const MEMORIES_RSVP_SUCCESS_DECLINED_DEFAULT = DEFAULT_DECLINED;

export type MemRsvpSuccessPhase = "idle" | "submitting" | "success";

type MemRsvpSuccessScreenProps = {
  phase: Exclude<MemRsvpSuccessPhase, "idle">;
  variant: "confirmed" | "declined";
  message?: string;
};

function resolveMessage(variant: "confirmed" | "declined", message?: string) {
  const trimmed = message?.trim();
  if (trimmed) return trimmed;
  return variant === "confirmed" ? DEFAULT_CONFIRMED : DEFAULT_DECLINED;
}

export function MemRsvpSuccessScreen({ phase, variant, message }: MemRsvpSuccessScreenProps) {
  const text = resolveMessage(variant, message);
  const spinning = phase === "submitting";

  return (
    <div className="mem-rsvp-success mem-card-in flex flex-col items-center px-2 py-6 text-center" aria-live="polite">
      <div className="relative mb-6 flex h-[7.5rem] w-[7.5rem] items-center justify-center">
        <span
          className={`mem-rsvp-success__ring absolute inset-0 rounded-full border-2 border-transparent border-t-[color:var(--accent)] border-r-[color:var(--accent-soft)] ${spinning ? "mem-rsvp-success__ring--spin" : "mem-rsvp-success__ring--done"}`}
          aria-hidden
        />
        <span
          className="absolute inset-3 rounded-full border border-[color:var(--accent-soft)] opacity-60"
          aria-hidden
        />
        <span className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center">
          <Image
            src={LOGO_SRC}
            alt=""
            width={72}
            height={64}
            className="h-auto w-[4.25rem] object-contain"
            priority
          />
        </span>
      </div>

      {phase === "submitting" ? (
        <p
          className="text-[13px] tracking-[0.22em] uppercase"
          style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
        >
          Enviando…
        </p>
      ) : (
        <MemWords
          className="mx-auto max-w-sm text-[17px] leading-relaxed"
          style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}
          stagger={38}
          preserveLines
        >
          {text}
        </MemWords>
      )}
    </div>
  );
}

const SUBMIT_MIN_MS = 1400;
const SUCCESS_HOLD_MS = 3200;

export function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Muestra spinner → mensaje CMS → redirige o refresca al hub. */
export async function playMemRsvpSuccessFlow(opts: {
  startedAt: number;
  variant: "confirmed" | "declined";
  setPhase: (phase: MemRsvpSuccessPhase) => void;
  onConfirmedNavigate: () => void;
  onDeclinedComplete?: () => void;
}) {
  const elapsed = Date.now() - opts.startedAt;
  await sleep(Math.max(0, SUBMIT_MIN_MS - elapsed));

  opts.setPhase("success");
  await sleep(SUCCESS_HOLD_MS);

  if (opts.variant === "confirmed") {
    opts.onConfirmedNavigate();
  } else {
    opts.setPhase("idle");
    opts.onDeclinedComplete?.();
  }
}
