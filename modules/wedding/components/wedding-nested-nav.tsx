"use client";

import { usePathname } from "next/navigation";
import type { WeddingEvent } from "@/lib/wedding-events/types";
import { WeddingNavSections } from "@/modules/wedding/components/wedding-nav-sections";

/** @deprecated Usar WeddingNavSections dentro de AdminSidebar */
export function WeddingNestedNav({
  events,
  multiEventEnabled,
  schemaReady = true,
}: {
  events: WeddingEvent[];
  multiEventEnabled: boolean;
  schemaReady?: boolean;
}) {
  const pathname = usePathname();
  return (
    <WeddingNavSections
      events={events}
      multiEventEnabled={multiEventEnabled}
      schemaReady={schemaReady}
      pathname={pathname}
    />
  );
}
