import type { ResolvedTheme } from "@/lib/theme/resolve";

/**
 * Ambient background per style preset. Fixed behind all content (z-0).
 *
 * Deliberately calm — no particles, auroras or halos. Each preset gets a
 * texture appropriate to its world:
 *   · grain  → fine film grain over the dark base (Modern Luxury)
 *   · none   → a whisper-soft vignette on the ivory base (Editorial Vogue)
 *   · paper  → warm cotton-paper grain (European Old Money)
 *
 * Server component — purely presentational.
 */

// Fine fractal-noise tile, encoded as a data URI (no network request).
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const PAPER =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.5' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23p)'/%3E%3C/svg%3E\")";

export function AnimatedBackground({ theme }: { theme: ResolvedTheme }) {
  // Memories: fondo crema plano y limpio (sin viñeta — evita el aspecto "foggy").
  if (theme.preset === "memories") return null;

  const texture = theme.tokens.texture;

  return (
    <div
      className="invite-bg"
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      {/* Soft tonal depth — a single, very subtle radial wash. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            texture === "grain"
              ? "radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, var(--bg) 82%, #fff) 0%, var(--bg) 58%)"
              : "radial-gradient(130% 90% at 50% 8%, color-mix(in srgb, var(--bg) 96%, #fff) 0%, var(--bg) 70%)",
        }}
      />

      {/* Texture overlay (grain / paper). */}
      {texture !== "none" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: texture === "paper" ? PAPER : GRAIN,
            backgroundRepeat: "repeat",
            mixBlendMode: texture === "paper" ? "multiply" : "overlay",
            opacity: texture === "paper" ? 0.06 : 0.05,
          }}
        />
      )}

      {/* Edge vignette — adds depth without drawing attention. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(110% 110% at 50% 50%, transparent 62%, color-mix(in srgb, var(--bg) 70%, #000) 100%)",
          opacity: texture === "none" ? 0.25 : 0.5,
        }}
      />
    </div>
  );
}
