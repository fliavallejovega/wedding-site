"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SerwistProvider } from "@serwist/next/react";
import { PWA_SW_URL } from "@/lib/pwa/config";

type Props = {
  children: ReactNode;
};

export function PwaSerwistProvider({ children }: Props) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") return;
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => setEnabled(true))
        : window.setTimeout(() => setEnabled(true), 1200);
    return () => {
      if (typeof window.cancelIdleCallback === "function" && typeof idle === "number") {
        window.cancelIdleCallback(idle);
      } else {
        window.clearTimeout(idle as number);
      }
    };
  }, []);

  if (process.env.NODE_ENV === "development" || !enabled) {
    return children;
  }

  return <SerwistProvider swUrl={PWA_SW_URL}>{children}</SerwistProvider>;
}
