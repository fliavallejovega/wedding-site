"use client";

import { useState } from "react";
import { MapPin, X } from "lucide-react";
import { track } from "@/lib/invitation/track-client";

interface MapLinksProps {
  address: string;
  lat?: string;
  lng?: string;
  /** Full URL override per app (when set, used instead of computed deep link). */
  googleMapsUrlOverride?: string;
  appleMapsUrlOverride?: string;
  wazeUrlOverride?: string;
  /** Button label (default: Ver Mapa). */
  triggerLabel?: string;
  /** Visual style of the trigger: minimal link (default), outline pill, Memories solid pill, or hub luxury. */
  triggerVariant?: "link" | "pill" | "memories" | "hub";
  /** Skip inner data-reveal when parent already animates (e.g. MemLiveLayer). */
  suppressReveal?: boolean;
  /** accent color from theme */
  accentColor?: string;
  textColor?: string;
  /** Per-event tracking context (gap #8). When set, opening fires `location_click`. */
  trackWeddingEventId?: string;
  trackGuestId?: string | null;
}

type AppLink = { name: string; shortName: string; url: string; bg: string; icon: string };

function pickUrl(override: string | undefined, fallback: string): string {
  const t = override?.trim();
  return t ? t : fallback;
}

export function MapLinks({
  address,
  lat,
  lng,
  googleMapsUrlOverride,
  appleMapsUrlOverride,
  wazeUrlOverride,
  triggerLabel = "Ver Mapa",
  triggerVariant = "link",
  suppressReveal = false,
  accentColor = "#b8956a",
  textColor = "#6b5d4f",
  trackWeddingEventId,
  trackGuestId,
}: MapLinksProps) {
  const [open, setOpen] = useState(false);

  const hasLocation =
    !!address?.trim() ||
    !!lat?.trim() ||
    !!lng?.trim() ||
    !!googleMapsUrlOverride?.trim() ||
    !!appleMapsUrlOverride?.trim() ||
    !!wazeUrlOverride?.trim();

  if (!hasLocation) return null;

  const addressLabel = address?.trim() || "Ubicación";

  const isPill = triggerVariant === "pill";
  const isMemories = triggerVariant === "memories";
  const isHub = triggerVariant === "hub";

  const coord = lat && lng ? `${lat},${lng}` : null;
  const addrQ = encodeURIComponent(addressLabel);
  const coordQ = coord ?? addrQ;

  const googleDefault = coord
    ? `https://www.google.com/maps/dir/?api=1&destination=${coord}`
    : `https://maps.google.com/?q=${addrQ}`;
  const appleDefault = coord
    ? `https://maps.apple.com/?ll=${coord}&q=${addrQ}&dirflg=d`
    : `https://maps.apple.com/?q=${addrQ}&dirflg=d`;
  const wazeDefault = coord
    ? `https://waze.com/ul?ll=${coordQ}&navigate=yes`
    : `https://waze.com/ul?q=${addrQ}&navigate=yes`;
  const uberDefault = coord
    ? `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${lat}&dropoff[longitude]=${lng}&dropoff[nickname]=${addrQ}`
    : `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${addrQ}`;

  const apps: AppLink[] = [
    {
      name: "Uber",
      shortName: "Uber",
      icon: "🚕",
      bg: "#000000",
      url: uberDefault,
    },
    {
      name: "Google Maps",
      shortName: "Google",
      icon: "🗺️",
      bg: "#4285f4",
      url: pickUrl(googleMapsUrlOverride, googleDefault),
    },
    {
      name: "Apple Maps",
      shortName: "Apple",
      icon: "🍎",
      bg: "#1c1c1e",
      url: pickUrl(appleMapsUrlOverride, appleDefault),
    },
    {
      name: "Waze",
      shortName: "Waze",
      icon: "🚗",
      bg: "#33ccff",
      url: pickUrl(wazeUrlOverride, wazeDefault),
    },
  ];

  const triggerClass = isHub
    ? "mem-hub-venue__cta inline-flex items-center justify-center gap-2"
    : isMemories
    ? "mem-cta-shimmer mt-5 inline-block rounded-full px-8 py-3 text-[15px] tracking-[0.14em] uppercase transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
    : isPill
      ? "group inline-flex items-center gap-2 rounded-full border px-5 py-2 text-[11px] tracking-[0.2em] uppercase transition-colors duration-300"
      : "group inline-flex items-center gap-1.5 text-sm tracking-widest uppercase transition-opacity duration-300 hover:opacity-60";

  const triggerStyle = isHub
    ? undefined
    : isMemories
    ? {
        backgroundColor: "var(--accent)",
        color: "#FBF8F0",
        fontFamily: "var(--font-sans)",
      }
    : isPill
      ? {
          fontFamily: "var(--font-body)",
          color: accentColor,
          borderColor: `color-mix(in srgb, ${accentColor} 45%, transparent)`,
          backgroundColor: "transparent",
        }
      : { fontFamily: "var(--font-body)", color: accentColor };

  const wrapperProps = suppressReveal ? {} : { "data-reveal": true };

  return (
    <div className="relative inline-block" {...wrapperProps}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            if (!v && trackWeddingEventId) {
              track("location_click", trackWeddingEventId, trackGuestId);
            }
            return !v;
          });
        }}
        className={triggerClass}
        style={triggerStyle}
        onMouseEnter={
          isPill
            ? (e) =>
                (e.currentTarget.style.backgroundColor = `color-mix(in srgb, ${accentColor} 10%, transparent)`)
            : undefined
        }
        onMouseLeave={
          isPill
            ? (e) => (e.currentTarget.style.backgroundColor = "transparent")
            : undefined
        }
      >
        {!isMemories && (
          <MapPin
            className={
              isHub
                ? "mem-hub-venue__cta-icon h-4 w-4"
                : isPill
                ? "h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110"
                : "h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5"
            }
          />
        )}
        {triggerLabel}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          <div
            className={
              isHub
                ? "mem-hub-map-sheet absolute bottom-full left-1/2 z-50 mb-3 w-[min(18rem,calc(100vw-2rem))] -translate-x-1/2 max-sm:fixed max-sm:bottom-auto max-sm:left-1/2 max-sm:top-1/2 max-sm:mb-0 max-sm:-translate-x-1/2 max-sm:-translate-y-1/2"
                : "absolute bottom-full left-1/2 z-50 mb-3 w-64 -translate-x-1/2 rounded-2xl border border-neutral-100 bg-white p-4 shadow-2xl max-sm:fixed max-sm:bottom-auto max-sm:left-1/2 max-sm:top-1/2 max-sm:mb-0 max-sm:-translate-x-1/2 max-sm:-translate-y-1/2"
            }
          >
            <div className="mb-3 flex items-center justify-between">
              <p
                className={
                  isHub
                    ? "mem-hub-map-sheet__title"
                    : "text-xs font-semibold uppercase tracking-widest"
                }
                style={isHub ? undefined : { color: textColor }}
              >
                Abrir en…
              </p>
              <button
                onClick={() => setOpen(false)}
                className={
                  isHub
                    ? "mem-hub-map-sheet__close"
                    : "rounded p-0.5 text-neutral-400 hover:text-neutral-700"
                }
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className={isHub ? "mem-hub-map-sheet__apps space-y-2" : "space-y-2"}>
              {apps.map((app) => (
                <a
                  key={app.name}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className={
                    isHub
                      ? "mem-hub-map-sheet__app group"
                      : "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-neutral-50"
                  }
                >
                  <div
                    className={
                      isHub
                        ? "mem-hub-map-sheet__app-icon"
                        : "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base shadow-sm"
                    }
                    style={isHub ? { backgroundColor: app.bg } : { backgroundColor: app.bg }}
                  >
                    {app.icon}
                  </div>
                  <div className={isHub ? "min-w-0 text-left" : undefined}>
                    <p
                      className={
                        isHub ? "mem-hub-map-sheet__app-name" : "text-sm font-medium text-neutral-800"
                      }
                    >
                      {app.name}
                    </p>
                    <p
                      className={
                        isHub
                          ? "mem-hub-map-sheet__app-address"
                          : "max-w-[150px] truncate text-xs text-neutral-400"
                      }
                    >
                      {addressLabel}
                    </p>
                  </div>
                </a>
              ))}
            </div>

            {!isHub && (
              <div className="absolute -bottom-2 left-1/2 hidden h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-neutral-100 bg-white sm:block" />
            )}
          </div>
        </>
      )}
    </div>
  );
}
