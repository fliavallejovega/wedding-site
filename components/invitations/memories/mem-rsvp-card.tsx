"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { MemLetters, MemWords } from "./memories-motion";

export function serif(size: string, weight = 400): React.CSSProperties {
  return { fontFamily: "var(--font-display)", fontWeight: weight, fontSize: size, color: "var(--heading)" };
}

export function sans(): React.CSSProperties {
  return { fontFamily: "var(--font-sans)" };
}

type MemFamilyRsvpCardProps = {
  title: string;
  deadline: string;
  subtitle?: string;
  children: ReactNode;
};

/** Canonical family-group RSVP card shell (MemFamilyRsvp). */
export function MemFamilyRsvpCard({ title, deadline, subtitle, children }: MemFamilyRsvpCardProps) {
  const body =
    subtitle ??
    `Confirma por cada persona antes del ${deadline}.`;

  return (
    <div
      className="mx-auto w-full max-w-md rounded-[28px] px-7 py-10 sm:px-10"
      data-reveal-scale
      style={{
        backgroundColor: "var(--surface)",
        border: "1px solid var(--accent-soft)",
        boxShadow: "0 24px 70px -28px rgba(60,55,40,0.45)",
      }}
    >
      <MemLetters
        as="p"
        className="mb-2 text-[13px] tracking-[0.32em] uppercase"
        style={{ ...sans(), color: "var(--accent)" }}
        stagger={22}
      >
        Confirmación de asistencia
      </MemLetters>
      <MemLetters
        as="h3"
        className="mem-zoom mem-title-glow mb-2"
        style={serif("clamp(1.65rem, 5.5vw, 2.15rem)", 600)}
        stagger={30}
      >
        {title}
      </MemLetters>
      <MemWords
        className="mx-auto mb-6 max-w-xs text-[15px] leading-relaxed"
        style={{ fontFamily: "var(--font-display)", color: "var(--text-muted)" }}
        stagger={45}
      >
        {body}
      </MemWords>
      {children}
    </div>
  );
}

export function ChoiceButton({
  label,
  Icon,
  active,
  onClick,
  disabled = false,
}: {
  label: string;
  Icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] leading-none transition-all duration-200 disabled:opacity-50"
      style={{
        border: `1px solid ${active ? "var(--accent)" : "var(--divider)"}`,
        backgroundColor: active ? "var(--accent)" : "transparent",
        color: active ? "#FBF8F0" : "var(--text-muted)",
        letterSpacing: "0.04em",
        ...sans(),
      }}
    >
      <Icon
        size={12}
        strokeWidth={2.2}
        style={{ flexShrink: 0, opacity: active ? 1 : 0.6 }}
      />
      <span className="truncate">{label}</span>
    </button>
  );
}
