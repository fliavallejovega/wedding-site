"use client";

import { Button } from "@/components/ui/button";
import {
  InvitationFontRoleSelect,
  useInvitationTypography,
} from "@/modules/admin/components/invitation-typography-context";
import type { InvitationFontRole } from "@/lib/fonts/invitation-font-registry";

const ROLES: InvitationFontRole[] = ["display", "serif", "sans"];

export function InvitationTypographyPanel({ embedded = false }: { embedded?: boolean }) {
  const { isPending, hasUnsavedChanges, saveTypography } = useInvitationTypography();

  return (
    <div
      className={
        embedded
          ? "space-y-3"
          : "rounded-lg border border-neutral-200 bg-neutral-50/80 p-4 space-y-3"
      }
    >
      {!embedded && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Tipografía de la invitación
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Solo afecta <code className="text-[11px]">/invite</code> y vistas de invitación.
            Los cambios aplican a todos los textos del mismo tipo. Pulsa guardar para aplicarlos.
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {ROLES.map((role) => (
          <InvitationFontRoleSelect key={role} role={role} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          onClick={saveTypography}
          disabled={isPending || !hasUnsavedChanges}
        >
          {isPending ? "Guardando…" : "Guardar tipografía"}
        </Button>
        {hasUnsavedChanges && !isPending && (
          <p className="text-xs text-amber-600">Hay cambios sin guardar</p>
        )}
      </div>
    </div>
  );
}
