import { cn } from "@/lib/utils";

interface WeddingButtonProps {
  /**
   * outlined — transparent bg + accent border (light templates)
   * filled   — warm-black bg + champagne text (primary CTA)
   * ghost    — no border, muted text, underline on hover
   */
  variant?: "outlined" | "filled" | "ghost";
  /** Desactiva hover shimmer/lift en CTAs simples (login, formularios). */
  effects?: boolean;
  size?: "sm" | "default";
  /** Render as any element — use as="a" for RSVP links */
  as?: React.ElementType;
  href?: string;
  target?: string;
  rel?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: React.MouseEventHandler;
  onMouseEnter?: React.MouseEventHandler;
  onMouseLeave?: React.MouseEventHandler;
  className?: string;
  /** Pass style={{ borderColor: "var(--accent)", color: "var(--accent)" }} for CMS theming */
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const variantClasses = {
  outlined: "border border-wedding-gold text-wedding-gold bg-transparent rounded-full",
  filled: "bg-wedding-warm-black text-wedding-champagne border border-transparent rounded-full",
  ghost:
    "border-0 text-wedding-brown underline-offset-4 hover:underline hover:opacity-70",
} as const;

const variantEffectClasses = {
  outlined: "lux-lift lux-glow lux-shimmer",
  filled: "lux-lift lux-glow lux-shimmer",
  ghost: "",
} as const;

const sizeClasses = {
  sm:      "px-6 py-2.5 text-[10px] tracking-[0.3em]",
  default: "px-10 py-4 text-[10px] tracking-[0.35em]",
} as const;

/**
 * Wedding CTA button.
 *
 * Static (login): use Tailwind token classes via variant.
 * Dynamic (invitation sections):
 *   <WeddingButton as="a" variant="outlined" style={{ borderColor: "var(--accent)", color: "var(--accent)" }}>
 */
const effectClasses =
  "lux-interactive lux-lift lux-glow lux-shimmer lux-press";

export function WeddingButton({
  variant = "outlined",
  size = "default",
  effects = true,
  as: Tag = "button",
  className,
  style,
  children,
  ...rest
}: WeddingButtonProps) {
  return (
    <Tag
      className={cn(
        "inline-flex items-center justify-center uppercase font-medium",
        effects && effectClasses,
        effects && variantEffectClasses[variant],
        !effects && "transition-colors duration-200 active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wedding-gold",
        "disabled:opacity-40 disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      style={{ fontFamily: "var(--font-geist-sans)", ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
