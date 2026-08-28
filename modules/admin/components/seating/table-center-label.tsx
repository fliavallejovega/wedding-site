import React from "react";

export const TableCenterLabel = React.memo(function TableCenterLabel({
  label,
  occupied,
  maxSeats,
  guestCount,
  textColor,
  unseatedNames,
  dense = false,
}: {
  label: string;
  occupied: number;
  maxSeats: number;
  guestCount: number;
  textColor: string;
  unseatedNames?: string[];
  /** Smaller typography and tighter copy when the table is small or has many seats. */
  dense?: boolean;
}) {
  if (dense) {
    return (
      <div className="pointer-events-none flex max-h-[42%] min-h-0 w-full flex-col items-center justify-center px-0.5 text-center">
        <p className="max-w-full truncate text-[10px] font-semibold leading-tight" style={{ color: textColor }}>
          {label}
        </p>
        <p className="mt-0.5 text-[9px] font-semibold tabular-nums leading-tight opacity-95" style={{ color: textColor }}>
          {occupied}/{maxSeats} · {guestCount} {guestCount === 1 ? "inv." : "inv."}
        </p>
        {unseatedNames && unseatedNames.length > 0 && (
          <p
            className="mt-0.5 max-w-full truncate text-[8px] leading-tight opacity-75"
            style={{ color: textColor }}
          >
            Sin asiento: {unseatedNames[0]}
            {unseatedNames.length > 1 ? ` +${unseatedNames.length - 1}` : ""}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="pointer-events-none flex max-h-[50%] min-h-0 w-full flex-col items-center justify-center px-1 text-center">
      <p className="max-w-full truncate text-xs font-semibold leading-tight" style={{ color: textColor }}>
        {label}
      </p>
      <p className="mt-0.5 text-[10px] leading-tight" style={{ color: textColor }}>
        <span className="block font-semibold tabular-nums">
          {occupied}/{maxSeats} asientos
        </span>
        <span className="block opacity-90">
          {guestCount} {guestCount === 1 ? "invitado" : "invitados"}
        </span>
      </p>
      {unseatedNames && unseatedNames.length > 0 && (
        <p className="mt-1 max-w-full truncate text-[9px] leading-tight opacity-80" style={{ color: textColor }}>
          Sin asiento: {unseatedNames.slice(0, 2).join(", ")}
          {unseatedNames.length > 2 ? ` +${unseatedNames.length - 2}` : ""}
        </p>
      )}
    </div>
  );
});
