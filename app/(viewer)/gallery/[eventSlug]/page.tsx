import { createClient } from "@/lib/supabase/server";
import { GalleryView } from "@/modules/gallery/components/gallery-view";
import { resolveWeddingEventBySlug } from "@/lib/wedding-events/resolve-event-slug";
import Link from "next/link";

export const metadata = { title: "Galería · Our Wedding" };

export default async function EventGalleryPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  const event = await resolveWeddingEventBySlug(eventSlug);
  const supabase = await createClient();

  const [
    {
      data: { user },
    },
    { data: settings },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("site_settings")
      .select("key, value")
      .in("key", [
        "gallery_enabled",
        "moderation_enabled",
        "public_gallery_enabled",
        "gallery_public_uploads_enabled",
        "gallery_title",
        "gallery_subtitle",
        "accent_color",
      ]),
  ]);

  const s = Object.fromEntries((settings ?? []).map((r) => [r.key, r.value]));

  const galleryEnabled = s["gallery_enabled"] === "true";
  const publicGalleryEnabled = s["public_gallery_enabled"] === "true";
  const moderationEnabled = s["moderation_enabled"] === "true";
  const publicUploadsEnabled = s["gallery_public_uploads_enabled"] === "true";
  const isAuthenticated = !!user;

  if (!galleryEnabled) {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center p-8 text-center"
        style={{ backgroundColor: "#0c0c0c" }}
      >
        <p className="mb-6 text-5xl opacity-20">📷</p>
        <h1
          className="mb-3 font-[family-name:--font-cormorant] text-3xl font-light"
          style={{ color: "#f0ece4" }}
        >
          La galería abre el día de la boda
        </h1>
        <p className="text-sm" style={{ color: "#6b6055" }}>
          Vuelve ese día para compartir y ver los momentos especiales.
        </p>
      </main>
    );
  }

  if (!publicGalleryEnabled && !isAuthenticated) {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center p-8 text-center"
        style={{ backgroundColor: "#0c0c0c" }}
      >
        <p className="mb-6 text-5xl opacity-20">🔒</p>
        <h1
          className="mb-3 font-[family-name:--font-cormorant] text-3xl font-light"
          style={{ color: "#f0ece4" }}
        >
          Acceso privado
        </h1>
        <p className="mb-8 text-sm" style={{ color: "#6b6055" }}>
          Inicia sesión con tu invitación para ver la galería.
        </p>
        <Link
          href={`/login?redirectTo=/gallery/${eventSlug}`}
          className="rounded-full px-8 py-3 text-sm font-medium transition-all"
          style={{ backgroundColor: "#c9a96e", color: "#0c0c0c" }}
        >
          Iniciar sesión
        </Link>
      </main>
    );
  }

  const { data: images } = await supabase
    .from("gallery_images")
    .select("id, url, caption, width, height")
    .eq("status", "approved")
    .eq("gallery_tier", "a")
    .eq("wedding_event_id", event.id)
    .order("created_at", { ascending: false });

  const baseTitle = s["gallery_title"] || "Galería";

  return (
    <GalleryView
      images={images ?? []}
      moderationEnabled={moderationEnabled}
      publicUploadsEnabled={publicUploadsEnabled}
      isAuthenticated={isAuthenticated}
      galleryTitle={`${baseTitle} — ${event.name}`}
      gallerySubtitle={s["gallery_subtitle"] || ""}
      accentColor={s["accent_color"] || "#c9a96e"}
      weddingEventId={event.id}
    />
  );
}
