"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { SeatingCanvas as SeatingCanvasType } from "./seating-canvas";

const SeatingCanvas = dynamic(
  () => import("./seating-canvas").then((m) => m.SeatingCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 flex items-center justify-center text-sm text-neutral-400">
        Cargando plano…
      </div>
    ),
  }
);

type Props = ComponentProps<typeof SeatingCanvasType>;

export function SeatingCanvasLoader(props: Props) {
  return <SeatingCanvas {...props} />;
}
