"use client";

import { useEffect, useState } from "react";

const LEVELS = [14, 16, 18, 20, 22] as const;
const DEFAULT = 3;
const KEY = "inv-text-size";

export function TextSizeControl() {
  const [level, setLevel] = useState(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(KEY);
    const initial = stored !== null ? Math.max(0, Math.min(LEVELS.length - 1, Number(stored))) : DEFAULT;
    setLevel(initial);
    document.documentElement.style.fontSize = `${LEVELS[initial]}px`;
    setReady(true);
  }, []);

  function change(delta: number) {
    const next = Math.max(0, Math.min(LEVELS.length - 1, level + delta));
    if (next === level) return;
    setLevel(next);
    document.documentElement.style.fontSize = `${LEVELS[next]}px`;
    localStorage.setItem(KEY, String(next));
  }

  if (!ready) return null;

  return (
    <div className="text-size-ctrl" role="group" aria-label="Tamaño del texto">
      <button
        type="button"
        className="text-size-ctrl__btn text-size-ctrl__btn--sm"
        onClick={() => change(-1)}
        disabled={level === 0}
        aria-label="Texto más pequeño"
      >
        A
      </button>
      <div className="text-size-ctrl__divider" aria-hidden />
      <button
        type="button"
        className="text-size-ctrl__btn text-size-ctrl__btn--lg"
        onClick={() => change(1)}
        disabled={level === LEVELS.length - 1}
        aria-label="Texto más grande"
      >
        A
      </button>
    </div>
  );
}
