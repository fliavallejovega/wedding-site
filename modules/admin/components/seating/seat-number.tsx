import React from "react";
import { cn } from "@/lib/utils";

export type SeatNumberVariant = "default" | "discrete" | "empty" | "ring" | "reserved";

export const SeatNumber = React.memo(function SeatNumber({
  value,
  className = "",
  variant = "default",
}: {
  value: number;
  className?: string;
  variant?: SeatNumberVariant;
}) {
  const styles: Record<SeatNumberVariant, string> = {
    discrete:
      "rounded px-0.5 py-px text-[8px] font-medium tabular-nums text-neutral-500 bg-white/70 ring-1 ring-neutral-200/70",
    empty:
      "inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-full border border-neutral-300/90 bg-white/95 text-[10px] font-semibold tabular-nums text-neutral-600 shadow-sm ring-1 ring-neutral-200/50",
    ring: "rounded-md bg-white/95 px-1 py-0.5 text-[9px] font-bold tabular-nums text-neutral-800 shadow-sm ring-1 ring-neutral-300/90",
    reserved:
      "rounded px-0.5 py-px text-[8px] font-medium tabular-nums text-neutral-500 bg-stone-50/95 ring-1 ring-dashed ring-stone-300/80",
    default:
      "rounded bg-white/90 px-1 py-0.5 text-[9px] font-semibold tabular-nums text-neutral-700 shadow-sm ring-1 ring-neutral-200/70",
  };

  return (
    <span className={cn("pointer-events-none select-none", styles[variant] ?? styles.default, className)}>
      {value}
    </span>
  );
});
