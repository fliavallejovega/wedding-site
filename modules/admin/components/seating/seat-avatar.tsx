import React from "react";
import { Baby } from "lucide-react";
import type { GuestGender, GuestSide } from "@/types/database";
import { cn } from "@/lib/utils";

/** Fallbacks servidos desde `public/` (no dependen de la máquina local). */
const SEATING_GUEST_MALE_SRC = "/seating-guest-male.png";
const SEATING_GUEST_FEMALE_SRC = "/seating-guest-female.png";
const SEATING_SIDE_GROOM_SRC = "/seating-side-groom.png";
const SEATING_SIDE_BRIDE_SRC = "/seating-side-bride.png";

const GENDER_BORDER: Record<GuestGender, string> = {
  male: "border-sky-300",
  female: "border-rose-300",
  child: "border-emerald-300",
  unspecified: "border-neutral-300",
};

const RSVP_WRAP: Record<string, string> = {
  confirmed: "",
  pending: "ring-1 ring-dashed ring-neutral-300/80 ring-offset-1 ring-offset-white",
  declined: "",
};

export type SeatAvatarGuest = {
  id: string;
  name: string;
  invitation_status: string | null;
  gender: GuestGender | null;
  /** Icono novio/novia en el canvas (no usar `side`, que es lado familiar del import). */
  seating_ceremony_side?: GuestSide | null;
  side?: string | null;
  avatar_url: string | null;
  avatar_style?: string | null;
};

/** Vector unitario hacia fuera de la mesa (coords locales de la mesa, y hacia abajo). */
export type NameOutward = { dx: number; dy: number };

export const SeatAvatar = React.memo(function SeatAvatar({
  guest,
  seatNumber,
  seatCount,
  sizePx,
  compact = false,
  selected = false,
  className = "",
  onClick,
  tableRotation = 0,
  omitInlineSeatNumber = false,
  nameOutward = null,
}: {
  guest: SeatAvatarGuest;
  seatNumber: number;
  seatCount: number;
  sizePx: number;
  compact?: boolean;
  selected?: boolean;
  className?: string;
  onClick?: () => void;
  tableRotation?: number;
  omitInlineSeatNumber?: boolean;
  nameOutward?: NameOutward | null;
}) {
  const gender = guest.gender ?? "unspecified";
  const ceremony = guest.seating_ceremony_side ?? null;
  const borderClass =
    ceremony === "novio"
      ? "border-sky-400"
      : ceremony === "novia"
        ? "border-rose-400"
        : GENDER_BORDER[gender] ?? GENDER_BORDER.unspecified;
  const rsvp = RSVP_WRAP[guest.invitation_status ?? "pending"] ?? RSVP_WRAP.pending;
  const iconSize = Math.max(14, Math.round(sizePx * 0.42));
  const declined = guest.invitation_status === "declined";

  const counterRotate = Math.abs(tableRotation) >= 2 ? -tableRotation : 0;
  const showNameOnRing = !compact;
  /** Borde del círculo + separación amplia hacia el costado (px). */
  const nameRadialGap = 24;
  const nameDist = sizePx / 2 + nameRadialGap;

  const nameTextClass = "line-clamp-2 text-[11px] font-semibold leading-snug text-neutral-900 w-full text-center";

  const fallbackVisual =
    ceremony === "novio" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={SEATING_SIDE_GROOM_SRC} alt="" className="h-full w-full object-cover" draggable={false} />
    ) : ceremony === "novia" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={SEATING_SIDE_BRIDE_SRC} alt="" className="h-full w-full object-cover" draggable={false} />
    ) : gender === "male" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={SEATING_GUEST_MALE_SRC} alt="" className="h-full w-full object-cover" draggable={false} />
    ) : gender === "female" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={SEATING_GUEST_FEMALE_SRC} alt="" className="h-full w-full object-cover" draggable={false} />
    ) : gender === "child" ? (
      <Baby className="text-emerald-600/85" style={{ width: iconSize, height: iconSize }} aria-hidden />
    ) : (
      <span className="block h-full w-full bg-neutral-100" aria-hidden />
    );

  const avatarCircle = (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full border-2 bg-white shadow-md",
        borderClass,
        rsvp,
        selected &&
          "z-[1] ring-2 ring-blue-500 ring-offset-1 ring-offset-white/80 outline-none"
      )}
      style={{ width: sizePx, height: sizePx }}
    >
      {guest.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={guest.avatar_url}
          alt=""
          className="h-full w-full object-cover"
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-b from-white to-neutral-50">
          {fallbackVisual}
        </div>
      )}
      {!omitInlineSeatNumber && (
        <span
          className="pointer-events-none absolute bottom-0.5 left-0.5 rounded px-0.5 text-[7px] font-medium tabular-nums leading-none text-neutral-500 shadow-sm ring-1 ring-neutral-200/70 bg-white/90"
          aria-hidden
        >
          {seatNumber}
        </span>
      )}
      {seatCount > 1 && (
        <span className="absolute -bottom-0.5 -right-0.5 min-w-[1.15rem] rounded-full bg-neutral-900 px-1 text-center text-[9px] font-semibold leading-tight text-white shadow">
          ×{seatCount}
        </span>
      )}
    </div>
  );

  const inner =
    showNameOnRing && nameOutward ? (
      <div
        className="relative shrink-0 overflow-visible"
        style={{ width: sizePx, height: sizePx }}
      >
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{avatarCircle}</div>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-[9.5rem] px-1"
          style={{
            transform: `translate(-50%, -50%) translate(${nameOutward.dx * nameDist}px, ${nameOutward.dy * nameDist}px)${counterRotate !== 0 ? ` rotate(${counterRotate}deg)` : ""}`,
            transformOrigin: "center center",
          }}
        >
          <p className={nameTextClass}>{guest.name}</p>
        </div>
      </div>
    ) : (
      <div
        className="relative shrink-0 overflow-visible"
        style={{ width: sizePx, height: sizePx }}
      >
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{avatarCircle}</div>
        {showNameOnRing && (
          <div
            className="pointer-events-none absolute left-1/2 top-full z-[1] mt-1 max-w-[7.5rem] -translate-x-1/2 px-0.5 text-center"
            style={
              counterRotate !== 0
                ? { transform: `translateX(-50%) rotate(${counterRotate}deg)` }
                : undefined
            }
          >
            <p className={nameTextClass}>{guest.name}</p>
          </div>
        )}
      </div>
    );

  const wrapClass = cn(
    "inline-flex shrink-0 flex-col items-center rounded-md outline-none",
    declined && "opacity-45",
    className
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          wrapClass,
          "p-0.5 transition-shadow focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1"
        )}
      >
        {inner}
      </button>
    );
  }

  return <div className={wrapClass}>{inner}</div>;
});
