"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { MemDualEventRsvp } from "@/components/invitations/memories/mem-dual-event-rsvp";

const MemDualEventRsvpDynamic = dynamic(
  () =>
    import("@/components/invitations/memories/mem-dual-event-rsvp").then((m) => ({
      default: m.MemDualEventRsvp,
    })),
  {
    loading: () => (
      <div className="flex min-h-[40vh] items-center justify-center px-6">
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Cargando formulario…
        </p>
      </div>
    ),
  }
);

export function MemDualEventRsvpLazy(props: ComponentProps<typeof MemDualEventRsvp>) {
  return <MemDualEventRsvpDynamic {...props} />;
}
