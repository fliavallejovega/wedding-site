import { cn } from "@/lib/utils";

export function InvitationFontShell({
  children,
  className,
  loaderClassName,
}: {
  children: React.ReactNode;
  className?: string;
  loaderClassName: string;
}) {
  return (
    <div className={cn(loaderClassName, className)}>{children}</div>
  );
}

/** @deprecated Use InvitationFontShell with loaderClassName from settings. */
export function MemoriesInvitationFontShell({
  children,
  className,
  loaderClassName,
}: {
  children: React.ReactNode;
  className?: string;
  loaderClassName?: string;
}) {
  return (
    <InvitationFontShell
      loaderClassName={loaderClassName ?? ""}
      className={className}
    >
      {children}
    </InvitationFontShell>
  );
}
