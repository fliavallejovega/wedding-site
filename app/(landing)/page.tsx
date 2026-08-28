import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { LandingCountdown } from "@/components/invitations/memories/landing-countdown";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let coupleNames = "";
  let weddingDate = "";
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("site_settings")
      .select("key, value")
      .in("key", ["couple_names", "wedding_date"]);
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    coupleNames = map.couple_names ?? "";
    weddingDate = map.wedding_date ?? "";
  } catch {
    // graceful fallback if RLS blocks unauthenticated read
  }

  const displayName = coupleNames || "Blei & Davo";

  return (
    <main
      className="min-h-[100svh] w-full flex flex-col items-center justify-center relative overflow-hidden"
      style={{ backgroundColor: "#6E7B63" }}
    >
      {/* Radial gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 40%, rgba(150,164,147,0.18) 0%, transparent 70%)",
        }}
      />

      {/* Corner flourishes */}
      <div className="hidden sm:block absolute top-5 left-5 text-white/20 text-2xl select-none pointer-events-none">✦</div>
      <div className="hidden sm:block absolute top-5 right-5 text-white/20 text-2xl select-none pointer-events-none">✦</div>
      <div className="hidden sm:block absolute bottom-5 left-5 text-white/20 text-2xl select-none pointer-events-none">✦</div>
      <div className="hidden sm:block absolute bottom-5 right-5 text-white/20 text-2xl select-none pointer-events-none">✦</div>

      {/* Border lines */}
      <div className="absolute top-12 inset-x-8 h-px bg-white/15" />
      <div className="absolute bottom-12 inset-x-8 h-px bg-white/15" />

      {/* ── Content ── */}
      <div className="relative z-10 flex flex-col items-center gap-8 px-6 text-center w-full max-w-sm mx-auto">

        {/* Couple names */}
        <div className="flex flex-col items-center gap-2">
          <h1
            className="text-[clamp(3rem,14vw,6rem)] italic text-white/90 leading-none tracking-tight"
            style={{ fontFamily: "var(--font-cormorant, Georgia, serif)" }}
          >
            {displayName}
          </h1>
          <p
            className="text-[10px] tracking-[0.45em] uppercase text-white/55 mt-1"
            style={{ fontFamily: "var(--font-geist-sans, system-ui, sans-serif)" }}
          >
            23 · agosto · 2026
          </p>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 w-40">
          <div className="flex-1 h-px bg-white/25" />
          <span className="text-white/35 text-xs">♡</span>
          <div className="flex-1 h-px bg-white/25" />
        </div>

        {/* Countdown — estilo Memories */}
        <LandingCountdown
          weddingDate={weddingDate || "2026-08-23"}
          ceremonyTime="16:00"
        />

        {/* CTA — large tap target */}
        <Link
          href="/login"
          className="mt-1 inline-flex items-center gap-3 px-8 py-4 rounded-full border border-white/30 text-white/80 text-xs tracking-[0.18em] uppercase active:scale-95 transition-all duration-200"
          style={{ minHeight: 52, WebkitTapHighlightColor: "transparent" }}
        >
          Ver mi invitación
          <span className="text-white/50">→</span>
        </Link>

        {/* iOS home indicator safe area */}
        <div className="pb-safe" />
      </div>
    </main>
  );
}
