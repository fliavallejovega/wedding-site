"use client";

import { Fragment, useEffect, useRef, useState } from "react";

interface TextRevealProps {
  /** Texto a revelar letra por letra. */
  children: string;
  /** Elemento contenedor (default: span). */
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  /** Milisegundos de stagger entre letras (default 32ms). */
  stagger?: number;
  /** Umbral del IntersectionObserver. */
  threshold?: number;
  /** Mantiene el texto en una sola línea (nombres completos sin salto entre palabras). */
  singleLine?: boolean;
}

function getTextRevealObserverOptions(threshold: number) {
  if (typeof window === "undefined") {
    return { threshold, rootMargin: "0px 0px -10% 0px" };
  }

  const touch =
    window.matchMedia?.("(hover: none)").matches ||
    window.matchMedia?.("(max-width: 768px)").matches;

  if (touch) {
    return { threshold: Math.min(threshold, 0.05), rootMargin: "0px 0px 10% 0px" };
  }

  return { threshold, rootMargin: "0px 0px -10% 0px" };
}

function ancestorsVisible(el: HTMLElement): boolean {
  const block = el.closest(".mem-live-block");
  const layer = el.closest(".mem-live-layer");
  if (!block && !layer) return true;
  if (block?.classList.contains("is-visible")) return true;
  if (layer?.classList.contains("is-visible")) return true;
  return false;
}

/**
 * Revela un string letra por letra: cada palabra va en una máscara
 * (`overflow: hidden`) y sus letras suben desde abajo con un `animation-delay`
 * escalonado. La animación se dispara al entrar en viewport (una sola vez).
 *
 * El CSS vive en `globals.css` (`.text-reveal*`, keyframe `letterIn`) y respeta
 * `prefers-reduced-motion` + el modo `.animations-off` del preview.
 */
export function TextReveal({
  children,
  as: Tag = "span",
  className,
  style,
  stagger = 32,
  threshold = 0.2,
  singleLine = false,
}: TextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const inMemories = el.closest(".mem-anim");
    const tryReveal = () => {
      if (!inMemories || ancestorsVisible(el)) {
        setVisible(true);
        return true;
      }
      return false;
    };

    if (tryReveal()) return;

    const watches: Element[] = [];
    const block = el.closest(".mem-live-block");
    const layer = el.closest(".mem-live-layer");
    if (block) watches.push(block);
    if (layer && layer !== block) watches.push(layer);

    const mo = new MutationObserver(() => {
      if (tryReveal()) mo.disconnect();
    });
    watches.forEach((node) =>
      mo.observe(node, { attributes: true, attributeFilter: ["class"] })
    );

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      mo.disconnect();
      return () => mo.disconnect();
    }

    const { threshold: t, rootMargin } = getTextRevealObserverOptions(threshold);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && tryReveal()) {
            observer.disconnect();
          }
        });
      },
      { threshold: t, rootMargin }
    );
    observer.observe(el);

    const fallback = window.setTimeout(() => {
      setVisible(true);
      observer.disconnect();
      mo.disconnect();
    }, inMemories ? 2200 : 1500);

    return () => {
      observer.disconnect();
      mo.disconnect();
      window.clearTimeout(fallback);
    };
  }, [threshold]);

  // Cada palabra es una unidad indivisible (`.text-reveal-word` = nowrap) con un
  // espacio REAL (rompible) entre palabras. Así el texto se mantiene en una línea
  // cuando cabe, pero envuelve por palabra cuando no cabe — nunca desborda en
  // móvil. `singleLine` ahora solo cambia las clases del contenedor (hooks CSS,
  // p. ej. nombres de padres); ya NO fuerza una sola línea inquebrable, porque
  // eso causaba desbordes horizontales con textos largos o tipografías anchas.
  const words = children.split(" ");
  let letterIndex = 0;

  return (
    <Tag
      ref={ref}
      aria-label={children}
      className={`text-reveal${singleLine ? " text-reveal--single" : ""}${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {words.map((word, wi) => (
        <Fragment key={wi}>
          {wi > 0 ? " " : null}
          <span
            className={`text-reveal-word${singleLine ? " text-reveal-word--line" : ""}`}
            aria-hidden
          >
            {Array.from(word).map((ch, ci) => {
              const delay = letterIndex * stagger;
              letterIndex += 1;
              return (
                <span
                  key={ci}
                  className="text-reveal-letter"
                  style={{ animationDelay: `${delay}ms` }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}
