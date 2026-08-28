"use client";

import type { InvitationFontRole } from "@/lib/fonts/invitation-font-registry";
import { useInvitationTypography } from "@/modules/admin/components/invitation-typography-context";

const ROLE_SAMPLE_TEXT: Record<InvitationFontRole, string> = {
  display: "Nuestros padres",
  serif: "Tu presencia es nuestro mejor regalo.",
  sans: "23 de Agosto de 2026",
};

const ROLE_PREVIEW_CLASS: Record<InvitationFontRole, string> = {
  display: "text-[1.35rem] font-semibold tracking-[0.06em] leading-tight text-neutral-800",
  serif: "text-[0.95rem] leading-relaxed text-neutral-700",
  sans: "text-xs uppercase tracking-[0.12em] text-neutral-600",
};

export function InvitationFontPreview({
  role,
  compact = false,
}: {
  role: InvitationFontRole;
  compact?: boolean;
}) {
  const { getEffectiveFontFamily, getEffectiveLabel } = useInvitationTypography();
  const fontFamily = getEffectiveFontFamily(role);
  const label = getEffectiveLabel(role);

  if (compact) {
    return (
      <p
        className="truncate text-sm text-neutral-700"
        style={{ fontFamily }}
        title={label}
        aria-label={`Vista previa: ${label}`}
      >
        Aa Bb Cc 123
      </p>
    );
  }

  return (
    <div
      className="rounded-md border border-neutral-200 bg-white px-3 py-2.5 space-y-1"
      aria-label={`Vista previa de ${label}`}
    >
      <p className="text-[10px] text-neutral-400 truncate">{label}</p>
      <p className={ROLE_PREVIEW_CLASS[role]} style={{ fontFamily }}>
        {ROLE_SAMPLE_TEXT[role]}
      </p>
    </div>
  );
}
