"use client";

import { useEffect, useRef } from "react";

const PARTICLE_COUNT = 20;

export function MemPartyBurst() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const timer = setTimeout(() => {
      el.style.display = "none";
    }, 1600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div ref={ref} className="mem-party-burst" aria-hidden>
      {Array.from({ length: PARTICLE_COUNT }, (_, i) => (
        <span
          key={i}
          className="mem-party-burst__p"
          style={{ "--p-i": i } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
