import { cn } from "@/lib/utils";

interface WeddingCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Inner padding scale */
  pad?: "sm" | "default" | "lg";
}

const padMap = {
  sm:      "p-4 sm:p-5",
  default: "p-6 sm:p-8",
  lg:      "p-8 sm:p-10 lg:p-12",
} as const;

/**
 * Hairline-bordered card for event details, decorative blocks, etc.
 *
 * Static (login): uses `border-wedding-divider` token.
 * Dynamic (invitation sections): override via `style={{ borderColor: "var(--divider)" }}`.
 */
export function WeddingCard({
  pad = "default",
  className,
  children,
  ...rest
}: WeddingCardProps) {
  return (
    <div
      className={cn("border border-wedding-divider", padMap[pad], className)}
      {...rest}
    >
      {children}
    </div>
  );
}
