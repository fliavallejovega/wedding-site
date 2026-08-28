"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  getNaturalTornPath,
  type NaturalTornVariant,
} from "@/lib/invitation/natural-torn-masks";

function buildTornMaskUrl(variant: NaturalTornVariant): string {
  const d = getNaturalTornPath(variant).replace(/\s+/g, " ").trim();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><path fill="white" d="${d}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function NaturalTornFrame({
  children,
  variant,
  className,
  style,
  warmGrade = true,
}: {
  children: ReactNode;
  variant: NaturalTornVariant;
  className?: string;
  style?: CSSProperties;
  warmGrade?: boolean;
}) {
  const maskUrl = useMemo(() => buildTornMaskUrl(variant), [variant]);
  const topBottom = variant === "photo-a" || variant === "photo-b";

  return (
    <div
      className={cn(
        "mem-natural-torn absolute inset-0 h-full w-full",
        topBottom && "mem-natural-torn--tb",
        className,
      )}
      style={style}
    >
      <div
        className={cn(
          "mem-natural-torn__clip relative h-full w-full overflow-hidden",
          warmGrade && "mem-warm-grade",
        )}
        style={{
          WebkitMaskImage: maskUrl,
          maskImage: maskUrl,
          WebkitMaskSize: "100% 100%",
          maskSize: "100% 100%",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      >
        {children}
      </div>
    </div>
  );
}
