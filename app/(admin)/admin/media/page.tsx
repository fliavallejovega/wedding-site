import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/session";
import { deleteMediaFormAction } from "@/modules/admin/actions/media";
import { UploadButton } from "@/modules/admin/components/upload-button";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

export const metadata = { title: "Media Library — CMS" };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default async function MediaPage() {
  await requireAdmin();
  const supabase = await createClient();

  const { data: media } = await supabase
    .from("cms_media")
    .select("id, url, mime_type, size, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">
            Media Library
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {media?.length ?? 0} file{media?.length !== 1 ? "s" : ""}
          </p>
        </div>
        <UploadButton prefix="media" label="Upload image" />
      </div>

      {!media || media.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white py-20 text-center">
          <p className="text-neutral-400 text-sm">No media files yet.</p>
          <p className="text-neutral-400 text-sm mt-1">
            Upload your first image using the button above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {media.map((item) => (
            <div
              key={item.id}
              className="group relative rounded-xl overflow-hidden border border-neutral-200 bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt=""
                className="w-full aspect-square object-cover"
                loading="lazy"
              />
              <div className="p-2 border-t border-neutral-100">
                <p className="text-xs text-neutral-500 truncate">
                  {formatBytes(item.size)}
                </p>
                <p className="text-xs text-neutral-400">
                  {new Date(item.created_at).toLocaleDateString()}
                </p>
              </div>
              <form
                action={deleteMediaFormAction}
                className="absolute top-2 right-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <input type="hidden" name="mediaId" value={item.id} />
                <Button
                  type="submit"
                  size="icon"
                  variant="destructive"
                  className="h-7 w-7"
                  title="Eliminar"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
