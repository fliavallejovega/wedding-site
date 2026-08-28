"use client";

import { useState, useEffect } from "react";
import { useReveal } from "@/hooks/use-reveal";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  variant: "a" | "b";
}

function useCountdown(dateStr: string) {
  const [diff, setDiff] = useState({ days: 0, hours: 0, mins: 0, secs: 0, past: false, ready: false });

  useEffect(() => {
    function update() {
      const target = new Date(dateStr).getTime();
      if (isNaN(target)) return;
      const d = target - Date.now();
      if (d <= 0) {
        setDiff({ days: 0, hours: 0, mins: 0, secs: 0, past: true, ready: true });
        return;
      }
      setDiff({
        days: Math.floor(d / 86400000),
        hours: Math.floor((d % 86400000) / 3600000),
        mins: Math.floor((d % 3600000) / 60000),
        secs: Math.floor((d % 60000) / 1000),
        past: false,
        ready: true,
      });
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [dateStr]);

  return diff;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

// Parse "2025-11-14" into display parts
function parseWeddingDate(dateStr: string) {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T12:00:00");
  if (isNaN(d.getTime())) return null;
  const daysFull = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  return {
    dayFull: daysFull[d.getDay()],
    day: d.getDate(),
    month: months[d.getMonth()],
    year: d.getFullYear(),
  };
}

export function CountdownSection({ content }: Props) {
  const ref = useReveal();
  const { days, hours, mins, secs, past, ready } = useCountdown(content.wedding_date);
  const parsed = parseWeddingDate(content.wedding_date);

  if (!content.wedding_date) return null;

  const units = [
    { label: "Días", value: days },
    { label: "Horas", value: hours },
    { label: "Minutos", value: mins },
    { label: "Segundos", value: secs },
  ];

  return (
    <section ref={ref} className="w-full py-28 sm:py-40 px-6 text-center">
      <p
        className="text-[11px] tracking-[0.5em] uppercase mb-14"
        style={{ fontFamily: "var(--font-sans)", color: "var(--accent)" }}
        data-reveal
      >
        {past ? "Ya estamos casados" : "Cuenta regresiva"}
      </p>

      {ready && !past && (
        <div
          className="mx-auto grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-12 max-w-3xl"
          data-reveal
          data-delay="100"
        >
          {units.map(({ label, value }) => (
            <div key={label} className="flex flex-col items-center">
              <span
                className="block tabular-nums"
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "clamp(3.4rem, 12vw, 6.5rem)",
                  lineHeight: 0.92,
                  color: "var(--heading)",
                }}
              >
                {pad(value)}
              </span>
              <span
                className="mt-4 text-[10px] uppercase"
                style={{
                  fontFamily: "var(--font-sans)",
                  letterSpacing: "0.42em",
                  paddingLeft: "0.42em",
                  color: "var(--text-muted)",
                }}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Refined save-the-date line */}
      {parsed && (
        <p
          className="mt-20 text-sm sm:text-base tracking-[0.32em] uppercase"
          style={{ fontFamily: "var(--font-sans)", color: "var(--text)" }}
          data-reveal
          data-delay="200"
        >
          {parsed.dayFull} · {parsed.day} {parsed.month} {parsed.year}
        </p>
      )}
    </section>
  );
}
