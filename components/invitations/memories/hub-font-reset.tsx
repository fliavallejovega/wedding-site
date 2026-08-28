"use client";

import { useEffect } from "react";

// The (viewer) layout renders TextSizeControl which sets html font-size to
// LEVELS[DEFAULT]=20px for the invitation. The hub CSS is designed at 16px,
// so rem units would all be 1.25× too large without this reset.
export function HubFontReset() {
  useEffect(() => {
    const prev = document.documentElement.style.fontSize;
    document.documentElement.style.fontSize = "16px";
    return () => {
      document.documentElement.style.fontSize = prev;
    };
  }, []);

  return null;
}
