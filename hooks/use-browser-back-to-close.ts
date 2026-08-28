"use client";

import { useEffect, useRef } from "react";

const HISTORY_STATE_KEY = "__wedding_overlay";

/**
 * Empuja una entrada al historial al abrir un overlay y la consume con el botón
 * "atrás" del navegador, para no salir de la PWA / página al cerrar una foto.
 */
export function useBrowserBackToClose(isOpen: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const ownsHistoryEntryRef = useRef(false);
  const closedViaBackRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;

    closedViaBackRef.current = false;
    ownsHistoryEntryRef.current = true;

    const currentState =
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};

    window.history.pushState(
      { ...currentState, [HISTORY_STATE_KEY]: true },
      "",
      window.location.href
    );

    function handlePopState() {
      if (!ownsHistoryEntryRef.current) return;
      closedViaBackRef.current = true;
      ownsHistoryEntryRef.current = false;
      onCloseRef.current();
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (ownsHistoryEntryRef.current && !closedViaBackRef.current) {
        ownsHistoryEntryRef.current = false;
        window.history.back();
      }
    };
  }, [isOpen]);
}
