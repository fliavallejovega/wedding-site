import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";

/** Anillos entrelazados — icono del tab Bingo en el hub. */
export const HubRingIcon = forwardRef<SVGSVGElement, Omit<LucideProps, "ref">>(
  function HubRingIcon({ className, ...props }, ref) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
        {...props}
      >
        <circle cx="9" cy="13" r="4.5" />
        <circle cx="15" cy="13" r="4.5" />
      </svg>
    );
  }
);
