"use client";

import { useEffect, useState } from "react";

const WEDDING_TARGET = new Date("2026-08-23T21:00:00Z").getTime();

export function CountdownWidget() {
  const [time, setTime] = useState<{ d: number; h: number; m: number } | null | "done">(null);

  useEffect(() => {
    const tick = () => {
      const diff = WEDDING_TARGET - Date.now();
      if (diff <= 0) {
        setTime("done");
        return;
      }
      setTime({
        d: Math.floor(diff / 864e5),
        h: Math.floor((diff % 864e5) / 36e5),
        m: Math.floor((diff % 36e5) / 6e4),
      });
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  if (time === null) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-50 rounded-lg border border-neutral-200 bg-white/90 backdrop-blur-sm shadow-sm px-3 py-2 lg:inset-x-auto lg:bottom-auto lg:top-4 lg:right-4">
      <p className="text-[9px] font-medium uppercase tracking-widest text-neutral-400 mb-1">
        Faltan para la boda
      </p>
      {time === "done" ? (
        <p className="text-xs font-semibold text-neutral-700">¡Ya llegó el día! 🎉</p>
      ) : (
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-bold tabular-nums text-neutral-800">{time.d}</span>
          <span className="text-[9px] text-neutral-400">días</span>
          <span className="text-sm font-semibold tabular-nums text-neutral-600 ml-1">
            {String(time.h).padStart(2, "0")}
          </span>
          <span className="text-[9px] text-neutral-400">h</span>
          <span className="text-sm font-semibold tabular-nums text-neutral-600">
            {String(time.m).padStart(2, "0")}
          </span>
          <span className="text-[9px] text-neutral-400">m</span>
        </div>
      )}
    </div>
  );
}
