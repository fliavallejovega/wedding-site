"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AdminMain({
  children,
  partyBar,
}: {
  children: React.ReactNode;
  partyBar?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isSeating = pathname.includes("/seating");

  return (
    <main
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        isSeating
          ? "overflow-hidden max-lg:pt-12 lg:p-0"
          : "overflow-y-auto max-lg:pt-12 px-4 pb-4 sm:px-6 sm:pb-6 lg:p-8"
      )}
    >
      {partyBar}
      {children}
    </main>
  );
}
