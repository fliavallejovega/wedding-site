"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { useReveal } from "@/hooks/use-reveal";
import { TextReveal } from "@/components/invitations/text-reveal";
import { cn } from "@/lib/utils";

function useInViewOnce(threshold = 0.12) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            setVisible(true);
            obs.disconnect();
          }
        });
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    obs.observe(el);
    const t = window.setTimeout(() => setVisible(true), 1800);
    return () => {
      obs.disconnect();
      window.clearTimeout(t);
    };
  }, [threshold]);

  return { ref, visible };
}

/** Revela letra por letra — títulos, nombres, fechas cortas. */
export function MemLetters({
  children,
  as: Tag = "span",
  className = "",
  style,
  stagger = 28,
  threshold = 0.1,
  singleLine = false,
}: {
  children: string;
  as?: React.ElementType;
  className?: string;
  style?: CSSProperties;
  stagger?: number;
  threshold?: number;
  singleLine?: boolean;
}) {
  if (!children.trim()) return null;
  return (
    <TextReveal
      as={Tag}
      className={className}
      style={style}
      stagger={stagger}
      threshold={threshold}
      singleLine={singleLine}
    >
      {children}
    </TextReveal>
  );
}

/** Revela palabra por palabra — párrafos largos. */
export function MemWords({
  children,
  as: Tag = "p",
  className = "",
  style,
  stagger = 70,
  preserveLines = false,
}: {
  children: string;
  as?: React.ElementType;
  className?: string;
  style?: CSSProperties;
  stagger?: number;
  /** Respeta saltos de línea del CMS (p. ej. firma «Att.» al final). */
  preserveLines?: boolean;
}) {
  const { ref, visible } = useInViewOnce(0.08);

  if (preserveLines) {
    const lines = children.replace(/\r\n/g, "\n").split("\n");
    let wordIndex = 0;

    return (
      <Tag
        ref={ref}
        className={`mem-words${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
        style={style}
      >
        {lines.map((line, lineIdx) => {
          if (!line.trim()) {
            return <br key={`break-${lineIdx}`} className="mem-words__break" aria-hidden />;
          }

          const words = line.trim().split(/\s+/).filter(Boolean);
          return (
            <span key={`line-${lineIdx}`} className="mem-words__line">
              {words.map((word, i) => {
                const delay = wordIndex * stagger;
                wordIndex += 1;
                return (
                  <span
                    key={`${lineIdx}-${word}-${i}`}
                    className="mem-words__item"
                    style={{ animationDelay: `${delay}ms` }}
                  >
                    {word}
                    {i < words.length - 1 ? "\u00a0" : ""}
                  </span>
                );
              })}
            </span>
          );
        })}
      </Tag>
    );
  }

  const words = children.split(/\s+/).filter(Boolean);

  return (
    <Tag
      ref={ref}
      className={`mem-words${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {words.map((word, i) => (
        <span
          key={`${word}-${i}`}
          className="mem-words__item"
          style={{ animationDelay: `${i * stagger}ms` }}
        >
          {word}
          {i < words.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </Tag>
  );
}

/** Línea decorativa que se dibuja al entrar en viewport. */
export function MemDivider({ className = "" }: { className?: string }) {
  const { ref, visible } = useInViewOnce(0.2);
  return (
    <span
      ref={ref as React.RefObject<HTMLSpanElement>}
      className={`mem-divider mx-auto my-4 block h-px w-10 origin-center${visible ? " is-visible" : ""}${className ? ` ${className}` : ""}`}
      style={{ backgroundColor: "var(--accent)" }}
      aria-hidden
    />
  );
}

/** Envuelve hijos con stagger de reveal escalonado. */
export function MemStagger({
  children,
  className = "",
  baseDelay = 0,
  step = 90,
}: {
  children: ReactNode;
  className?: string;
  baseDelay?: number;
  step?: number;
}) {
  const items = Array.isArray(children) ? children : [children];
  return (
    <div className={className}>
      {items.map((child, i) => (
        <div
          key={i}
          data-reveal
          className="mem-stagger-item"
          style={{ transitionDelay: `${baseDelay + i * step}ms` }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

/** Bloque interactivo: responde al toque en móvil. */
export function MemLiveBlock({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mem-live-block mem-touchable ${className}`}>{children}</div>;
}

/** Sección viva: ref + mem-live-block + is-visible al scroll. */
export function MemLiveSection({
  children,
  className = "",
  as: Tag = "section",
  threshold = 0.12,
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  threshold?: number;
}) {
  const ref = useReveal(threshold);
  return (
    <Tag ref={ref} className={cn("mem-live-block mem-touchable", className)}>
      {children}
    </Tag>
  );
}

/** Capa con entrada escalonada dentro de una sección. */
export function MemLiveLayer({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <div
      data-reveal
      className={cn("mem-live-layer", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
