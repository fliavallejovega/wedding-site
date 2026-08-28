"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Contenedor de contenido para rutas /admin/wedding/* (sin sidebar propio). */
export function WeddingContentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isSeatingFullscreen = pathname.includes("/seating");

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        isSeatingFullscreen ? "overflow-hidden" : "min-w-0"
      )}
    >
      {children}
    </div>
  );
}

/** @deprecated Usar WeddingContentShell */
export const WeddingLayoutShell = WeddingContentShell;
