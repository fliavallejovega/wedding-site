import { cn } from "@/lib/utils";

interface WeddingContainerProps {
  /** max-w-xl (narrow) | max-w-2xl (default) | max-w-4xl (wide) */
  size?: "narrow" | "default" | "wide";
  /** center children horizontally (adds items-center + text-center) */
  center?: boolean;
  className?: string;
  children: React.ReactNode;
}

const sizeMap = {
  narrow: "max-w-xl",
  default: "max-w-2xl",
  wide: "max-w-4xl",
} as const;

/**
 * Centered max-width wrapper with consistent horizontal padding.
 * Replaces the repeated `w-full max-w-* mx-auto px-6 sm:px-8 lg:px-14` pattern.
 */
export function WeddingContainer({
  size = "default",
  center = false,
  className,
  children,
}: WeddingContainerProps) {
  return (
    <div
      className={cn(
        "w-full mx-auto px-6 sm:px-8 lg:px-14",
        sizeMap[size],
        center && "flex flex-col items-center text-center",
        className
      )}
    >
      {children}
    </div>
  );
}
