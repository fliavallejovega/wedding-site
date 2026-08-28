import { cn } from "@/lib/utils";

interface WeddingHeadingProps extends React.HTMLAttributes<HTMLElement> {
  /** HTML element to render */
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "span";
  /**
   * Visual size variant.
   * display — hero couple names (fluid clamp)
   * 2xl     — large section titles
   * xl      — pull-quotes, closing messages
   * lg      — sub-section names, venue titles
   * md      — supporting text
   * label   — ALL-CAPS micro-labels with wide tracking
   */
  size?: "display" | "2xl" | "xl" | "lg" | "md" | "label";
  /** Typeface: serif = Cormorant, sans = Geist */
  font?: "serif" | "sans";
  /** Italic style */
  italic?: boolean;
  /** Letter spacing override */
  tracking?: "tight" | "normal" | "wide" | "widest";
  /** Weight override */
  weight?: "light" | "normal" | "medium";
}

const sizeClasses: Record<NonNullable<WeddingHeadingProps["size"]>, string> = {
  display: "text-[clamp(2.8rem,10vw,6.5rem)] leading-[0.95] tracking-tight",
  "2xl":   "text-4xl sm:text-5xl leading-tight",
  xl:      "text-2xl sm:text-3xl leading-snug",
  lg:      "text-xl sm:text-2xl leading-snug",
  md:      "text-lg leading-relaxed",
  label:   "text-[10px] tracking-[0.5em] uppercase font-medium",
};

const trackingClasses: Record<
  NonNullable<WeddingHeadingProps["tracking"]>,
  string
> = {
  tight:   "tracking-tight",
  normal:  "tracking-normal",
  wide:    "tracking-wide",
  widest:  "tracking-[0.4em]",
};

const weightClasses: Record<
  NonNullable<WeddingHeadingProps["weight"]>,
  string
> = {
  light:  "font-light",
  normal: "font-normal",
  medium: "font-medium",
};

/**
 * Typographic heading for the wedding design system.
 *
 * Static usage (login, no CMS theme):
 *   <WeddingHeading size="display" italic className="text-wedding-warm-black">
 *
 * Dynamic usage (invitation sections with CMS theme):
 *   <WeddingHeading size="xl" italic style={{ color: "var(--heading)", fontFamily: "var(--font-heading)" }}>
 */
export function WeddingHeading({
  as: Tag = "h2",
  size = "xl",
  font = "serif",
  italic = false,
  tracking,
  weight = "light",
  className,
  style,
  children,
  ...rest
}: WeddingHeadingProps) {
  const fontFamily =
    font === "serif"
      ? "var(--font-cormorant)"
      : "var(--font-geist-sans)";

  return (
    <Tag
      className={cn(
        sizeClasses[size],
        weightClasses[weight],
        italic && "italic",
        tracking && trackingClasses[tracking],
        className
      )}
      style={{ fontFamily, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
