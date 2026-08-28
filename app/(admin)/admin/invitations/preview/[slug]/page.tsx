import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { getInvitationDataBySlug } from "@/modules/invitation/queries";
import { InvitationTypeA } from "@/modules/invitation/components/invitation-type-a";
import { InvitationTypeB } from "@/modules/invitation/components/invitation-type-b";
import { InvitationRey } from "@/components/invitations/rey/invitation-rey";
import { InvitationMemories } from "@/components/invitations/memories/invitation-memories";
import type { TemplateSlug } from "@/lib/theme/resolve";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import { getWeddingEventsAdmin } from "@/lib/wedding-events/queries";

const VALID_SLUGS: TemplateSlug[] = ["invitation_type_a", "invitation_type_b"];

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ event?: string; animations?: string; preset?: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  return { title: `Preview — ${slug}` };
}

/** Build a preview href preserving event + animations + preset params, with overrides. */
function previewHref(
  targetSlug: string,
  opts: { event?: string; animations?: string; preset?: string }
): string {
  const params = new URLSearchParams();
  if (opts.event) params.set("event", opts.event);
  if (opts.animations === "false") params.set("animations", "false");
  if (opts.preset) params.set("preset", opts.preset);
  const qs = params.toString();
  return `/admin/invitations/preview/${targetSlug}${qs ? `?${qs}` : ""}`;
}

export default async function InvitationPreviewPage({ params, searchParams }: PageProps) {
  await requireAdmin();

  const { slug } = await params;
  const { event: eventSlug, animations, preset } = await searchParams;
  const animationsOff = animations === "false";

  if (!VALID_SLUGS.includes(slug as TemplateSlug)) {
    notFound();
  }

  const data = await getInvitationDataBySlug(slug as TemplateSlug, eventSlug, preset);

  if (!data) {
    notFound();
  }

  const events = isMultiEventWeddingEnabled() ? await getWeddingEventsAdmin() : [];

  // Los presets "rey" / "memories" reemplazan el layout completo (cualquier tipo).
  const Template =
    data.theme.preset === "rey"
      ? InvitationRey
      : data.theme.preset === "memories"
        ? InvitationMemories
        : data.slug === "invitation_type_b"
          ? InvitationTypeB
          : InvitationTypeA;

  return (
    <div className="relative">
      {/* Admin preview banner — sticky at top, above invitation */}
      <div className="fixed top-0 inset-x-0 z-50 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 bg-neutral-900 text-white text-xs">
        <span className="font-medium tracking-wide">Admin Preview — {data.slug}</span>

        {/* Event badge */}
        {eventSlug && (
          <span className="rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30 px-2 py-0.5 text-[10px] uppercase tracking-wide">
            {eventSlug}
          </span>
        )}

        <span className="flex-1" />

        <a href={previewHref("invitation_type_a", { event: eventSlug, animations, preset })} className="opacity-60 hover:opacity-100 underline">
          Type A
        </a>
        <a href={previewHref("invitation_type_b", { event: eventSlug, animations, preset })} className="opacity-60 hover:opacity-100 underline">
          Type B
        </a>
        {events.map((ev) => (
          <a
            key={ev.id}
            href={previewHref(data.slug, { event: ev.slug, animations, preset })}
            className="opacity-60 hover:opacity-100 underline"
          >
            {ev.name}
          </a>
        ))}

        {/* Preset toggles (preview sin tocar la config global) */}
        <a
          href={previewHref(data.slug, { event: eventSlug, animations, preset: preset === "rey" ? undefined : "rey" })}
          className={`underline ${preset === "rey" ? "text-emerald-300" : "opacity-60 hover:opacity-100"}`}
        >
          {preset === "rey" ? "Rey ✓" : "Ver como Rey"}
        </a>
        <a
          href={previewHref(data.slug, { event: eventSlug, animations, preset: preset === "memories" ? undefined : "memories" })}
          className={`underline ${preset === "memories" ? "text-emerald-300" : "opacity-60 hover:opacity-100"}`}
        >
          {preset === "memories" ? "Memories ✓" : "Ver como Memories"}
        </a>

        {/* Animations toggle */}
        <a
          href={previewHref(data.slug, { event: eventSlug, animations: animationsOff ? undefined : "false", preset })}
          className={`underline ${animationsOff ? "text-amber-300" : "opacity-60 hover:opacity-100"}`}
        >
          {animationsOff ? "Animaciones: OFF" : "Animaciones: ON"}
        </a>

        <a href="/admin/content" className="opacity-60 hover:opacity-100 underline">
          ← Edit Content
        </a>
      </div>

      {/* Offset the invitation below the fixed banner; .animations-off freezes reveals */}
      <div className={`pt-8 ${animationsOff ? "animations-off" : ""}`}>
        <Template
          content={data.content}
          theme={data.theme}
          guestRsvp={null}
          menuCatalog={data.menuCatalog}
          invitationSlug={data.slug}
        />
      </div>
    </div>
  );
}
