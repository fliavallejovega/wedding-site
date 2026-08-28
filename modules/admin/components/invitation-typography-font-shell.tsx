"use client";

import { fullInvitationFontClassName } from "@/lib/fonts/invitation-fonts";
import { cn } from "@/lib/utils";

/** Carga todas las fuentes de invitación para previews en el CMS. */
export function InvitationTypographyFontShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn(fullInvitationFontClassName, className)}>{children}</div>;
}
