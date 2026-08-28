"use client";

import {
  INVITATION_FONT_ROLE_LABELS,
  type InvitationFontRole,
} from "@/lib/fonts/invitation-font-registry";
import {
  InvitationFontRoleSelect,
  useInvitationTypographyOptional,
} from "@/modules/admin/components/invitation-typography-context";

export function InvitationFieldFontControl({ role }: { role: InvitationFontRole }) {
  const ctx = useInvitationTypographyOptional();
  if (!ctx) return null;

  const { getEffectiveLabel } = ctx;

  return (
    <div className="rounded-md border border-dashed border-neutral-200 bg-neutral-50/60 px-2.5 py-2 space-y-1.5">
      <p className="text-[11px] text-neutral-500 leading-snug">
        <span className="font-medium text-neutral-600">
          {INVITATION_FONT_ROLE_LABELS[role]}
        </span>
        {" · "}
        <span>{getEffectiveLabel(role)}</span>
      </p>
      <InvitationFontRoleSelect role={role} compact />
    </div>
  );
}
