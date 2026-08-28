import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { GalleryImageCard } from "@/modules/admin/components/gallery-image-card";
import { GallerySettingToggle } from "@/modules/admin/components/gallery-setting-toggle";
import { ApproveAllPendingButton } from "@/modules/admin/components/approve-all-pending-button";
import type { GalleryImageStatus } from "@/types/database";

const GALLERY_SETTINGS = [
  {
    key: "gallery_enabled",
    label: "Galería activa",
    description: "Los invitados pueden ver la galería en vivo del hub",
  },
  {
    key: "moderation_enabled",
    label: "Moderación",
    description: "Las fotos nuevas requieren aprobación antes de publicarse",
  },
  {
    key: "public_gallery_enabled",
    label: "Galería pública",
    description: "Visitantes sin sesión pueden ver fotos aprobadas",
  },
  {
    key: "gallery_public_uploads_enabled",
    label: "Subidas públicas",
    description: "Visitantes sin sesión pueden subir fotos",
  },
] as const;

const STATUS_ORDER: GalleryImageStatus[] = ["pending", "approved", "hidden", "deleted"];

type GalleryImageRow = {
  id: string;
  url: string;
  caption: string | null;
  status: string;
  uploader_id: string | null;
  uploader_name: string | null;
  created_at: string;
  gallery_tier: "a" | "b";
};

async function resolveUploaderNamesByUserId(
  images: GalleryImageRow[]
): Promise<Map<string, string>> {
  const userIds = [
    ...new Set(
      images
        .filter((img) => !img.uploader_name?.trim() && img.uploader_id)
        .map((img) => img.uploader_id as string)
    ),
  ];
  const result = new Map<string, string>();
  if (userIds.length === 0) return result;

  const { data: profiles } = await adminClient
    .from("profiles")
    .select("id, user_id")
    .in("user_id", userIds);

  const profileIds = (profiles ?? []).map((p) => p.id);
  if (profileIds.length === 0) return result;

  const { data: guests } = await adminClient
    .from("guests")
    .select("profile_id, name")
    .in("profile_id", profileIds)
    .eq("active", true)
    .is("deleted_at", null);

  const nameByProfileId = new Map((guests ?? []).map((g) => [g.profile_id, g.name]));
  for (const profile of profiles ?? []) {
    const name = nameByProfileId.get(profile.id);
    if (name) result.set(profile.user_id, name);
  }

  return result;
}

function resolveUploaderLabel(
  image: GalleryImageRow,
  namesByUserId: Map<string, string>
): string {
  const storedName = image.uploader_name?.trim();
  if (storedName) return storedName;
  if (image.uploader_id) {
    return namesByUserId.get(image.uploader_id) ?? "Invitado registrado";
  }
  return "Subida pública";
}

type Props = {
  weddingEventId: string;
  eventName: string;
  eventSlug: string;
};

export async function EventGalleryAdmin({ weddingEventId, eventName, eventSlug }: Props) {
  const supabase = await createClient();

  const [{ data: settings }, { data: images }] = await Promise.all([
    supabase
      .from("site_settings")
      .select("key, value")
      .in("key", GALLERY_SETTINGS.map((s) => s.key)),
    supabase
      .from("gallery_images")
      .select("id, url, caption, status, uploader_id, uploader_name, created_at, gallery_tier")
      .eq("wedding_event_id", weddingEventId)
      .not("status", "eq", "deleted")
      .order("created_at", { ascending: false }),
  ]);

  const imageRows = (images ?? []) as GalleryImageRow[];
  const uploaderNamesByUserId = await resolveUploaderNamesByUserId(imageRows);
  const settingsMap = Object.fromEntries((settings ?? []).map((s) => [s.key, s.value]));

  const imagesByStatus = STATUS_ORDER.reduce<Record<GalleryImageStatus, GalleryImageRow[]>>(
    (acc, s) => {
      acc[s] = imageRows.filter((img) => img.status === s);
      return acc;
    },
    { pending: [], approved: [], hidden: [], deleted: [] }
  );

  const pendingCount = imagesByStatus.pending?.length ?? 0;
  const publicGalleryUrl = `/gallery/${eventSlug}`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-1 text-2xl font-semibold text-neutral-900">
          Galería en vivo — {eventName}
        </h1>
        <p className="text-sm text-neutral-500">
          Fotos del hub y subidas públicas de este evento.{" "}
          <a href={publicGalleryUrl} className="text-neutral-700 underline" target="_blank" rel="noreferrer">
            Ver galería pública
          </a>
        </p>
        {pendingCount > 0 && (
          <div className="mt-4 flex items-center gap-4">
            <p className="text-sm font-medium text-amber-600">
              {pendingCount} foto{pendingCount !== 1 ? "s" : ""} pendiente{pendingCount !== 1 ? "s" : ""} de revisión
            </p>
            <ApproveAllPendingButton pendingCount={pendingCount} weddingEventId={weddingEventId} eventSlug={eventSlug} />
          </div>
        )}
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-5">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-700">
          Ajustes globales
        </h2>
        {GALLERY_SETTINGS.map((s) => (
          <GallerySettingToggle
            key={s.key}
            settingKey={s.key}
            label={s.label}
            description={s.description}
            checked={settingsMap[s.key] === "true"}
            eventSlug={eventSlug}
          />
        ))}
      </div>

      {(["pending", "approved", "hidden"] as GalleryImageStatus[]).map((status) => {
        const list = imagesByStatus[status] ?? [];
        if (list.length === 0) return null;
        return (
          <div key={status}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-neutral-600 capitalize">
              {status} ({list.length})
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((img) => (
                <GalleryImageCard
                  key={img.id}
                  id={img.id}
                  url={img.url}
                  caption={img.caption}
                  status={img.status as GalleryImageStatus}
                  uploaderName={resolveUploaderLabel(img, uploaderNamesByUserId)}
                  createdAt={img.created_at}
                  eventSlug={eventSlug}
                  galleryTier={img.gallery_tier === "b" ? "b" : "a"}
                />
              ))}
            </div>
          </div>
        );
      })}

      {imageRows.length === 0 && (
        <div className="rounded-xl border border-dashed border-neutral-300 py-16 text-center">
          <p className="text-sm text-neutral-400">Aún no hay fotos para este evento.</p>
        </div>
      )}
    </div>
  );
}
