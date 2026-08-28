"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { MemRsvp } from "@/components/invitations/memories/memories-rsvp";

const MemRsvpDynamic = dynamic(
  () =>
    import("@/components/invitations/memories/memories-rsvp").then((m) => ({
      default: m.MemRsvp,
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

export function MemRsvpLazy(props: ComponentProps<typeof MemRsvp>) {
  return <MemRsvpDynamic {...props} />;
}
