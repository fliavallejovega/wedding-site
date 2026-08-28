"use client";

import { useEffect, useRef } from "react";

interface TiltOptions {
  /** Inclinación máxima en grados (default 7). */
  max?: number;
  /** Escala al pasar el cursor (default 1.02). */
  scale?: number;
  /** Actualizar variables `--glare-x/--glare-y` para el brillo (default true). */
  glare?: boolean;
}

/**
 * Tilt 3D reactivo al cursor para tarjetas / fotos premium. Devuelve un `ref`
 * que se asigna al elemento; este rota hacia el cursor con un resorte suave y
 * vuelve a plano al salir. Actualiza `--glare-x/--glare-y` para un brillo que
 * sigue al puntero (combinar con `.lux-glare`).
 *
 * Sin efecto si `prefers-reduced-motion` o en dispositivos táctiles (evita
 * competir con el scroll). Usa `requestAnimationFrame` y limpia listeners.
 */
export function useTilt<T extends HTMLElement = HTMLDivElement>({
  max = 7,
  scale = 1.02,
  glare = true,
}: TiltOptions = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia?.("(hover: none)").matches
    ) {
      return;
    }

    let frame: number | null = null;
    let rx = 0;
    let ry = 0;
    let s = 1;

    const apply = () => {
      frame = null;
      el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${s})`;
    };
    const schedule = () => {
      if (frame == null) frame = requestAnimationFrame(apply);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width; // 0..1
      const py = (e.clientY - r.top) / r.height;
      ry = (px - 0.5) * 2 * max;
      rx = -(py - 0.5) * 2 * max;
      s = scale;
      if (glare) {
        el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      }
      schedule();
    };
    const onLeave = () => {
      rx = 0;
      ry = 0;
      s = 1;
      schedule();
    };

    el.style.willChange = "transform";
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame != null) cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [max, scale, glare]);

  return ref;
}
