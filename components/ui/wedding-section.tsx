import { cn } from "@/lib/utils";

interface WeddingSectionProps {
  /** Vertical padding scale */
  spacing?: "compact" | "default" | "generous";
  /** Horizontal alignment of children */
  align?: "center" | "start";
  /** Render as any block element (default: div — outer <section ref> stays raw for useReveal) */
  as?: React.ElementType;
  className?: string;
  children: React.ReactNode;
}

const spacingMap = {
  compact: "py-12 sm:py-16",
  default: "py-16 sm:py-20 lg:py-28",
  generous: "py-24 sm:py-32 lg:py-40",
} as const;

/**
 * Inner content wrapper for invitation sections.
 *
 * The outer animated `<section ref={ref}>` stays as a raw element
 * (for useReveal). This component handles consistent padding + alignment.
 */
export function WeddingSection({
  spacing = "default",
  align = "start",
  as: Tag = "div",
  className,
  children,
}: WeddingSectionProps) {
  return (
    <Tag
      className={cn(
        "w-full",
        spacingMap[spacing],
        align === "center" && "flex flex-col items-center text-center",
        className
      )}
    >
      {children}
    </Tag>
  );
}
