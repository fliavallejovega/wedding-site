import { InvitationFontShell } from "@/components/fonts/invitation-font-shell";

export function FullInvitationFontShell({
  children,
  className,
  loaderClassName,
}: {
  children: React.ReactNode;
  className?: string;
  loaderClassName: string;
}) {
  return (
    <InvitationFontShell loaderClassName={loaderClassName} className={className}>
      {children}
    </InvitationFontShell>
  );
}
