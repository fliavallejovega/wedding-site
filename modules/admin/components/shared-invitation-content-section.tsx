import { StylePresetPicker } from "@/modules/admin/components/style-preset-picker";
import { ContentForm } from "@/modules/admin/components/content-form";
import { InvitationPhotosManager } from "@/modules/admin/components/invitation-photos-manager";
import { MemoriesContentEditor } from "@/modules/admin/components/memories-content-editor";
import { InvitationContentTypographyShell } from "@/modules/admin/components/invitation-content-typography-shell";
import { loadInvitationContentEditorData } from "@/modules/admin/queries/invitation-content-editor";
import { fetchMenuCatalogAdmin } from "@/modules/admin/queries/menu-options";
import { getInvitationTypographyContext } from "@/lib/invitation/typography-settings";
import type { InvitationPhoto } from "@/types/database";

const SHARED_TABS = [
  "global",
  "main",
  "experience",
  "music",
  "gallery",
  "unused",
] as const;

export async function SharedInvitationContentSection({
  eventSlug,
  weddingEventId,
  eventContentInitial,
  eventPhotos,
}: {
  eventSlug?: string;
  weddingEventId?: string;
  eventContentInitial?: Record<string, string>;
  eventPhotos?: InvitationPhoto[];
} = {}) {
  const data = await loadInvitationContentEditorData("type_a");
  if (!data) return null;

  const typographyContext = await getInvitationTypographyContext();

  const menuCatalog =
    data.currentPreset === "memories" && weddingEventId
      ? await fetchMenuCatalogAdmin(weddingEventId)
      : null;

  const isMemories = data.currentPreset === "memories";

  return (
    <section id="invitacion-compartida" className="mb-10 scroll-mt-6">
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
        <span className="mt-0.5 text-sky-600 text-sm">ℹ</span>
        <div>
          <p className="text-sm font-medium text-sky-900">
            Contenido compartido (Invitación A)
          </p>
          <p className="mt-0.5 text-xs text-sky-800 leading-relaxed">
            La mayoría del contenido es compartido. El <strong>countdown</strong>, la{" "}
            <strong>ceremonia</strong>, la <strong>música</strong> y secciones del{" "}
            <strong>hub</strong> (menú, mesa, experiencia) se configuran por evento en esta
            página (Religiosa / Civil).
          </p>
        </div>
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4">
        Estilo de diseño
      </h2>
      <div className="bg-white rounded-xl border border-neutral-200 p-6 mb-8">
        <StylePresetPicker initialPreset={data.currentPreset} />
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4">
        Textos de la invitación
      </h2>
      <div className="bg-white rounded-xl border border-neutral-200 p-6 mb-8">
        <InvitationContentTypographyShell
          initialTypography={typographyContext.typography}
          presetFonts={typographyContext.presetFonts}
        >
          {isMemories ? (
            <MemoriesContentEditor
              content={data.content}
              mergedStringMap={data.mergedStringMap}
              photos={data.photos}
              eventPhotos={eventPhotos}
              weddingEventId={weddingEventId}
              eventContentInitial={eventContentInitial}
              eventSlug={eventSlug}
              menuCatalog={menuCatalog ?? undefined}
            />
          ) : (
            <>
              <ContentForm
                typeSlug="invitation_type_a"
                content={data.content}
                mergedStringMap={data.mergedStringMap}
                visibleTabs={[...SHARED_TABS]}
                embedded
              />
              <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4 mt-10">
                Mini galería de fotos
              </h2>
              <p className="text-sm text-neutral-500 mb-4">
                Estas fotos aparecen en la sección de galería dentro de la invitación.
              </p>
              <div id="mini-gallery" className="scroll-mt-6">
                <InvitationPhotosManager
                  typeSlug="invitation_type_a"
                  initialPhotos={data.photos}
                />
              </div>
            </>
          )}
        </InvitationContentTypographyShell>
      </div>
    </section>
  );
}
