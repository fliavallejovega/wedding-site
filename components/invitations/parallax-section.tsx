"use client";

import { useEffect, useRef } from "react";

interface ParallaxSectionProps {
  children: React.ReactNode;
  /** Factor de desplazamiento relativo al scroll (0 = sin parallax). */
  speed?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Aplica un desplazamiento vertical sutil al hijo en función de la posición de
 * scroll, creando profundidad. Usa `requestAnimationFrame` + listener pasivo y
 * se desactiva por completo con `prefers-reduced-motion`.
 *
 * El offset se calcula respecto al centro del viewport para que el efecto sea
 * simétrico (no se dispara en exceso al inicio o final de la página).
 */
export function ParallaxSection({
  children,
  speed = 0.15,
  className,
  style,
}: ParallaxSectionProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || speed === 0) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let frame: number | null = null;

    const update = () => {
      frame = null;
      const rect = el.getBoundingClientRect();
      const viewportCenter = window.innerHeight / 2;
      const elementCenter = rect.top + rect.height / 2;
      const offset = (elementCenter - viewportCenter) * -speed;
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    };

    const schedule = () => {
      if (frame == null) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame != null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [speed]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ willChange: "transform", ...style }}
    >
      {children}
    </div>
  );
}
