import Link from "next/link";
import { PWA_APP_NAME, PWA_THEME_COLOR } from "@/lib/pwa/config";

export const metadata = {
  title: "Sin conexión",
};

export default function OfflinePage() {
  return (
    <main
      className="min-h-[100svh] w-full flex flex-col items-center justify-center px-6 text-center"
      style={{ backgroundColor: PWA_THEME_COLOR }}
    >
      <p
        className="text-[10px] tracking-[0.45em] uppercase text-white/55 mb-4"
        style={{ fontFamily: "var(--font-geist-sans, system-ui, sans-serif)" }}
      >
        Sin conexión
      </p>
      <h1
        className="text-3xl italic text-white/90 mb-3"
        style={{ fontFamily: "var(--font-cormorant, Georgia, serif)" }}
      >
        {PWA_APP_NAME}
      </h1>
      <p className="max-w-xs text-sm leading-relaxed text-white/75 mb-8">
        No hay internet en este momento. Vuelve a intentarlo cuando recuperes la señal.
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 text-xs tracking-[0.16em] uppercase text-white/85"
      >
        Reintentar
      </Link>
    </main>
  );
}
