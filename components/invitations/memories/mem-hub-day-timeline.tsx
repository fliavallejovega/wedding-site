"use client";

import {
  Camera, Car, Church, Clock, Crown, Diamond, Disc3,
  Flower2, Gift, GlassWater, Glasses, Heart,
  Moon, Music2, Sparkles, Star, Sun, Utensils, UtensilsCrossed, Wine,
  type LucideIcon,
} from "lucide-react";
import type { GuestHubDayTimelineEvent } from "@/modules/guest/queries/guest-hub-timeline";
import { useReveal } from "@/hooks/use-reveal";

const ICON_BY_KEY: Record<string, LucideIcon> = {
  Camera, Car, Church, Clock, Crown, Diamond, Disc3,
  Flower2, Gift, GlassWater, Glasses, Heart,
  Moon, Music2, Sparkles, Star, Sun, Utensils, UtensilsCrossed, Wine,
};

const TYPE_ICONS: Record<string, LucideIcon> = {
  ceremony:    Church,
  cocktail:    Wine,
  reception:   Music2,
  dinner:      Utensils,
  party:       Disc3,
  preparation: Sparkles,
  photo:       Camera,
  video:       Heart,
  transport:   Car,
  vendor:      Crown,
  technical:   Clock,
  other:       Star,
};
const FALLBACK: LucideIcon[] = [Church, Wine, Music2, Utensils, Disc3, Sparkles, Star];

type Props = {
  events: GuestHubDayTimelineEvent[];
  preview?: boolean;
};

export function MemHubDayTimeline({ events, preview = false }: Props) {
  const ref = useReveal();
  const items = events.filter((e) => e.title?.trim());

  if (items.length === 0) {
    return (
      <section className="w-full px-6 py-10 text-center">
        <p className="text-sm" style={{ fontFamily: "var(--font-sans)", color: "var(--text-muted)" }}>
          El Orden Del Día Se Publicará Muy Pronto.
        </p>
      </section>
    );
  }

  return (
    <section
      ref={preview ? undefined : ref}
      className="relative w-full px-4 py-8"
      aria-label="Orden Del Día"
    >
      <p
        data-reveal={preview ? undefined : true}
        className="mb-10 text-center"
        style={{
          fontFamily: "var(--font-display)",
          fontStyle: "italic",
          fontSize: "clamp(1.3rem, 5vw, 1.75rem)",
          color: "var(--heading)",
        }}
      >
        Itinerario De Actividades
      </p>

      <div className="mem-tl2-wrap">
        <span
          className="mem-timeline-rail"
          data-reveal={preview ? undefined : true}
          aria-hidden
        />

        <div className="mem-tl2-list">
          {items.map((item, i) => {
            const Icon =
              (item.iconKey ? ICON_BY_KEY[item.iconKey] : null) ??
              TYPE_ICONS[item.eventType] ??
              FALLBACK[i % FALLBACK.length];
            const iconLeft = i % 2 === 0;
            const delay = i * 140;

            const iconEl = (
              <span className="mem-tl2-icon mem-tl2-icon--float" style={{ animationDelay: `${i * 0.4}s` }} aria-hidden>
                <Icon size={18} strokeWidth={1.4} />
              </span>
            );

            const textEl = (
              <div className={iconLeft ? "mem-tl2-text mem-tl2-text--r" : "mem-tl2-text mem-tl2-text--l"}>
                {item.timeLabel && <p className="mem-tl2-time">{item.timeLabel}</p>}
                <p className="mem-tl2-title">{item.title}</p>
                {item.location && <p className="mem-tl2-loc">{item.location}</p>}
              </div>
            );

            return (
              <div key={item.id} className="mem-tl2-row mem-touchable">
                <div
                  className="mem-tl2-col mem-tl2-col--l mem-left"
                  data-reveal={preview ? undefined : true}
                  style={{ transitionDelay: `${delay}ms` }}
                >
                  {iconLeft ? iconEl : textEl}
                </div>

                <div className="mem-tl2-center" aria-hidden>
                  <span
                    className="mem-tl2-dot"
                    data-reveal-scale={preview ? undefined : true}
                    style={{ transitionDelay: `${delay + 70}ms` }}
                  />
                </div>

                <div
                  className="mem-tl2-col mem-tl2-col--r mem-right"
                  data-reveal={preview ? undefined : true}
                  style={{ transitionDelay: `${delay}ms` }}
                >
                  {iconLeft ? textEl : iconEl}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
