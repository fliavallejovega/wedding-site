import { ContentForm } from "@/modules/admin/components/content-form";
import { loadInvitationContentEditorData } from "@/modules/admin/queries/invitation-content-editor";

const PARTY_TABS = ["party"] as const;

export async function PartyContentSection() {
  const data = await loadInvitationContentEditorData("type_b");
  if (!data) return null;

  return (
    <section id="fiesta-privada" className="mb-10 scroll-mt-6">
      <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <span className="mt-0.5 text-amber-500 text-sm">ℹ</span>
        <div>
          <p className="text-sm font-medium text-amber-800">Fiesta privada</p>
          <p className="mt-0.5 text-xs text-amber-700 leading-relaxed">
            Ubicación y hora de la fiesta. Se muestra en la invitación justo
            después de la sección Ceremonia.
          </p>
        </div>
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-700 mb-4">
        Fiesta privada
      </h2>
      <div className="bg-white rounded-xl border border-neutral-200 p-6">
        <ContentForm
          typeSlug="invitation_type_b"
          content={data.content}
          mergedStringMap={data.mergedStringMap}
          visibleTabs={[...PARTY_TABS]}
          embedded
          hideSharedMeta
        />
      </div>
    </section>
  );
}
