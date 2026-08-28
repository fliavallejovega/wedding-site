import { cn } from "@/lib/utils";

interface WeddingDividerProps extends React.HTMLAttributes<HTMLElement> {
  ornament?: "star" | "diamond" | "none";
}

export function WeddingDivider({
  ornament = "star",
  style,
  className,
  ...rest
}: WeddingDividerProps) {
  if (ornament === "none") {
    return (
      <hr
        className={cn("w-full border-t border-wedding-divider", className)}
        style={style}
        {...rest}
      />
    );
  }

  const glyph = ornament === "diamond" ? "◇" : "✦";

  return (
    <div
      className={cn("flex items-center gap-4 w-full max-w-xs", className)}
      {...rest}
    >
      <span
        className="flex-1 border-t border-wedding-divider"
        style={style ? { borderColor: style.borderColor } : undefined}
      />
      <span
        className="text-base select-none text-wedding-gold"
        style={style ? { color: style.color ?? style.borderColor } : undefined}
      >
        {glyph}
      </span>
      <span
        className="flex-1 border-t border-wedding-divider"
        style={style ? { borderColor: style.borderColor } : undefined}
      />
    </div>
  );
}
