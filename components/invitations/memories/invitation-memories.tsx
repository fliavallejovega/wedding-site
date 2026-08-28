import { Fragment, type ReactNode } from "react";
import { InvitationShell } from "@/components/invitations/invitation-shell";
import {
  MemHero,
  MemCountdown,
  MemDateRow,
  MemEventBlock,
  MemArrivalSection,
  MemVenueExterior,
  MemTimeline,
  MemLoveAndParents,
  MemPalette,
  MemGift,
  TornPhoto,
} from "./memories-sections";
import { MemRsvpLazy } from "./mem-rsvp-lazy";
import { MemDualEventRsvpLazy } from "./mem-dual-event-rsvp-lazy";
import { MemMusicPlayer } from "./memories-music-player";
import {
  MemEventTabProvider,
  MemEventTabSwitcher,
  MemEventTabPanels,
} from "./mem-event-tab-context";
import {
  resolveGlobalInvitationPhotoContent,
  resolveMemoriesPhotoSets,
} from "@/lib/invitation/memories-photos";
import {
  buildMemoriesSectionVisibilityState,
  hasItineraryContent,
  type MemoriesSectionId,
} from "@/lib/invitation/memories-section-visibility";
import { hasArrivalInvitationContent } from "@/lib/invitation/arrival-content";
import { isPerEventInvitationSectionId } from "@/lib/invitation/memories-section-order";
import { resolveMemoriesInvitationContent } from "@/lib/invitation/resolve-memories-content";
import { isMultiEventWeddingEnabled } from "@/lib/feature-flags/multi-event-wedding";
import {
  resolveDefaultEventTabId,
} from "@/lib/wedding-events/resolve-active-event";
import { getPrimaryEvent } from "@/lib/wedding-events/queries";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme, TemplateSlug } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";
import type { WeddingMenuCatalog, GuestMealChoiceRow } from "@/lib/menu/types";
import { emptyMenuCatalog } from "@/lib/menu/types";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  guestRsvp?: GuestRsvpState | null;
  familyGroup?: import("@/lib/family-groups/types").FamilyGroupRsvp | null;
  invitationSlug?: TemplateSlug | null;
  menuCatalog?: WeddingMenuCatalog;
  mealChoicesByGuestId?: Record<string, GuestMealChoiceRow[]>;
  eventRsvps?: EventGuestRsvpState[];
  eventContents?: Record<string, InvitationContent>;
}

/**
 * Invitación con el preset "memories" — "Diseño Memories".
 * El orden de bloques sigue `memories_section_order` (CMS); la visibilidad sigue los interruptores.
 */
export async function InvitationMemories({
  content: baseContent,
  theme,
  guestRsvp = null,
  familyGroup = null,
  invitationSlug = null,
  menuCatalog = emptyMenuCatalog(),
  mealChoicesByGuestId = {},
  eventRsvps = [],
  eventContents = {},
}: Props) {
  const invitedEvents = eventRsvps.filter((e) => e.invited);
  const isDualEvent =
    isMultiEventWeddingEnabled() && invitedEvents.length >= 2;
  const primaryEvent = isDualEvent ? await getPrimaryEvent() : null;

  const content = isDualEvent
    ? baseContent
    : resolveMemoriesInvitationContent(baseContent, eventRsvps, eventContents);

  const singleEventContent =
    !isDualEvent && invitedEvents.length === 1
      ? (eventContents[invitedEvents[0]!.weddingEventId] ?? content)
      : content;

  const globalPhotoContent = isDualEvent
    ? resolveGlobalInvitationPhotoContent(
        content,
        eventContents,
        primaryEvent?.id ?? null,
        invitedEvents.map((e) => e.weddingEventId)
      )
    : {
        cover_image_url: content.cover_image_url ?? null,
        gallery_photos: content.gallery_photos ?? [],
      };

  const { heroImgs, photoAImgs, photoBImgs, avatarImgs } = resolveMemoriesPhotoSets(
    globalPhotoContent.cover_image_url,
    globalPhotoContent.gallery_photos
  );

  const visibilityContent: InvitationContent = isDualEvent
    ? {
        ...content,
        cover_image_url: globalPhotoContent.cover_image_url ?? content.cover_image_url,
        gallery_photos: globalPhotoContent.gallery_photos,
      }
    : singleEventContent;

  const overrides = content.memories_sections;
  const singleEventVisibility = buildMemoriesSectionVisibilityState(
    visibilityContent,
    invitationSlug,
    overrides
  );
  const show = (id: MemoriesSectionId) => singleEventVisibility[id];

  const sectionVisibilityByEventId = isDualEvent
    ? Object.fromEntries(
        invitedEvents.map((ev) => [
          ev.weddingEventId,
          buildMemoriesSectionVisibilityState(
            eventContents[ev.weddingEventId] ?? content,
            invitationSlug,
            overrides
          ),
        ])
      )
    : {};

  const invitationOrder = content.memories_invitation_section_order;

  const defaultTabId = isDualEvent
    ? resolveDefaultEventTabId(eventRsvps, eventContents) ?? invitedEvents[0]!.weddingEventId
    : "";

  const r2Origin = process.env.R2_PUBLIC_BASE_URL
    ? (() => {
        try {
          return new URL(process.env.R2_PUBLIC_BASE_URL).origin;
        } catch {
          return null;
        }
      })()
    : null;

  const firstPerEventSectionId = isDualEvent
    ? invitationOrder.find((id) => isPerEventInvitationSectionId(id))
    : undefined;

  function renderPerEventSection(
    id: MemoriesSectionId,
    event: EventGuestRsvpState,
    sectionContent: InvitationContent
  ): ReactNode {
    const eventId = event.weddingEventId;
    if (!(sectionVisibilityByEventId[eventId]?.[id] ?? false)) return null;

    let node: ReactNode = null;

    switch (id) {
      case "countdown":
        node = <MemCountdown content={sectionContent} />;
        break;
      case "date":
        node = <MemDateRow content={sectionContent} />;
        break;
      case "ceremony":
        node = (
          <MemEventBlock
            icon="church"
            title="Ceremonia"
            lines={
              [[sectionContent.ceremony_time, sectionContent.venue_name].filter(Boolean).join(" - ")].filter(
                Boolean
              ) as string[]
            }
            address={sectionContent.venue_address}
            lat={sectionContent.venue_lat}
            lng={sectionContent.venue_lng}
            googleMapsUrlOverride={sectionContent.maps_url_override}
            appleMapsUrlOverride={sectionContent.apple_maps_url_override}
            wazeUrlOverride={sectionContent.waze_url_override}
          />
        );
        break;
      case "arrival": {
        const hasExterior =
          Boolean(sectionContent.venue_image_url?.trim()) &&
          sectionContent.venue_exterior_enabled !== false;
        if (!hasArrivalInvitationContent(sectionContent) && !hasExterior) return null;
        node = (
          <>
            <MemArrivalSection content={sectionContent} />
            <MemVenueExterior
              imageUrl={sectionContent.venue_image_url}
              enabled={sectionContent.venue_exterior_enabled !== false}
            />
          </>
        );
        break;
      }
      case "itinerary":
        if (!hasItineraryContent(sectionContent)) return null;
        node = (
          <div className="mem-defer-paint">
            <MemTimeline content={sectionContent} />
          </div>
        );
        break;
      default:
        return null;
    }

    return node;
  }

  function resolveLoveParentsContent(): InvitationContent {
    if (invitedEvents.length === 1) {
      return eventContents[invitedEvents[0]!.weddingEventId] ?? content;
    }
    return content;
  }

  function musicContentForEvent(eventId: string): InvitationContent {
    return eventContents[eventId] ?? content;
  }

  function resolveMusicContent(): InvitationContent {
    if (invitedEvents.length === 1) {
      return musicContentForEvent(invitedEvents[0]!.weddingEventId);
    }
    if (!isDualEvent && invitedEvents.length === 0) {
      return content;
    }
    if (defaultTabId) {
      return musicContentForEvent(defaultTabId);
    }
    return content;
  }

  function renderSection(id: MemoriesSectionId): ReactNode {
    if (isDualEvent && isPerEventInvitationSectionId(id)) {
      const panels = invitedEvents.map((event) => ({
        eventId: event.weddingEventId,
        node: renderPerEventSection(id, event, eventContents[event.weddingEventId] ?? content),
      }));
      return (
        <>
          {id === firstPerEventSectionId && <MemEventTabSwitcher events={invitedEvents} />}
          <MemEventTabPanels panels={panels} />
        </>
      );
    }

    if (!show(id)) return null;

    const sectionContent = singleEventContent;

    switch (id) {
      case "hero":
        return <MemHero images={heroImgs} />;
      case "countdown":
        return <MemCountdown content={sectionContent} />;
      case "music": {
        if (isDualEvent && invitedEvents.length >= 2) {
          return (
            <MemMusicPlayer
              perEventHeaders={invitedEvents.map((event) => {
                const c = musicContentForEvent(event.weddingEventId);
                return {
                  eventId: event.weddingEventId,
                  coupleNames: c.couple_names,
                  kicker: c.memories_music_kicker,
                  lede: c.memories_music_lede,
                };
              })}
            />
          );
        }
        const musicContent = resolveMusicContent();
        return (
          <MemMusicPlayer
            coupleNames={musicContent.couple_names}
            kicker={musicContent.memories_music_kicker}
            lede={musicContent.memories_music_lede}
          />
        );
      }
      case "date":
        return <MemDateRow content={sectionContent} />;
      case "love_parents":
        if (isDualEvent && invitedEvents.length >= 2) {
          const panels = invitedEvents.map((event) => ({
            eventId: event.weddingEventId,
            node: (
              <MemLoveAndParents
                content={eventContents[event.weddingEventId] ?? content}
              />
            ),
          }));
          return <MemEventTabPanels panels={panels} />;
        }
        return <MemLoveAndParents content={resolveLoveParentsContent()} />;
      case "ceremony":
        return (
          <MemEventBlock
            icon="church"
            title="Ceremonia"
            lines={
              [[sectionContent.ceremony_time, sectionContent.venue_name].filter(Boolean).join(" - ")].filter(
                Boolean
              ) as string[]
            }
            address={sectionContent.venue_address}
            lat={sectionContent.venue_lat}
            lng={sectionContent.venue_lng}
            googleMapsUrlOverride={sectionContent.maps_url_override}
            appleMapsUrlOverride={sectionContent.apple_maps_url_override}
            wazeUrlOverride={sectionContent.waze_url_override}
          />
        );
      case "arrival":
        return (
          <>
            <MemArrivalSection content={sectionContent} />
            <MemVenueExterior
              imageUrl={sectionContent.venue_image_url}
              enabled={sectionContent.venue_exterior_enabled !== false}
            />
          </>
        );
      case "party":
        if (invitationSlug !== "invitation_type_b") return null;
        return (
          <MemEventBlock
            icon="wine"
            title="Fiesta"
            lines={
              [
                sectionContent.reception_time?.trim(),
                sectionContent.reception_venue?.trim(),
                sectionContent.reception_address?.trim(),
              ].filter(Boolean) as string[]
            }
            address={sectionContent.reception_address || sectionContent.venue_address}
            lat={sectionContent.reception_lat || sectionContent.venue_lat}
            lng={sectionContent.reception_lng || sectionContent.venue_lng}
            googleMapsUrlOverride={sectionContent.maps_url_override}
            appleMapsUrlOverride={sectionContent.apple_maps_url_override}
            wazeUrlOverride={sectionContent.waze_url_override}
            partyToggle={
              guestRsvp ? { initialAttendsParty: guestRsvp.attends_party } : undefined
            }
          />
        );
      case "torn_a":
        return <TornPhoto images={photoAImgs} seed={5} />;
      case "palette":
        return <MemPalette content={sectionContent} />;
      case "itinerary":
        return (
          <div className="mem-defer-paint">
            <MemTimeline content={sectionContent} />
          </div>
        );
      case "torn_b":
        return <TornPhoto images={photoBImgs} seed={8} />;
      case "gift":
        return (
          <div className="mem-defer-paint">
            <MemGift content={content} />
          </div>
        );
      case "rsvp":
        return (
          <div id="rsvp" className="mem-defer-paint">
            {isDualEvent ? (
              <MemDualEventRsvpLazy
                invitedEvents={invitedEvents}
                eventContents={eventContents}
                defaultTabId={defaultTabId}
                primaryEventId={primaryEvent?.id ?? null}
                guestRsvp={guestRsvp}
                familyGroup={familyGroup}
                menuCatalog={menuCatalog}
                mealChoicesByGuestId={mealChoicesByGuestId}
                avatarImgs={avatarImgs}
                sectionVisibilityByEventId={sectionVisibilityByEventId}
                successConfirmedMessage={content.memories_rsvp_success_confirmed}
                successDeclinedMessage={content.memories_rsvp_success_declined}
                showPartyToggle={invitationSlug === "invitation_type_b"}
              />
            ) : (
              <MemRsvpLazy
                guestRsvp={guestRsvp}
                familyGroup={familyGroup}
                images={avatarImgs}
                deadline={sectionContent.rsvp_deadline}
                menuCatalog={menuCatalog}
                mealChoicesByGuestId={mealChoicesByGuestId}
                menuEnabled={show("menu")}
                successConfirmedMessage={sectionContent.memories_rsvp_success_confirmed}
                successDeclinedMessage={sectionContent.memories_rsvp_success_declined}
              />
            )}
          </div>
        );
      default:
        return null;
    }
  }

  const sections = invitationOrder.map((id) => (
    <Fragment key={id}>{renderSection(id)}</Fragment>
  ));

  return (
    <>
      {r2Origin && <link rel="preconnect" href={r2Origin} crossOrigin="anonymous" />}
      <InvitationShell content={content} theme={theme}>
        <div
          className="mem-anim mx-auto w-full max-w-[480px] overflow-hidden sm:max-w-[600px] lg:max-w-[760px]"
          style={{ backgroundColor: "var(--surface)", boxShadow: "0 12px 60px rgba(60,55,40,0.16)" }}
        >
          {isDualEvent ? (
            <MemEventTabProvider defaultEventId={defaultTabId}>{sections}</MemEventTabProvider>
          ) : (
            sections
          )}
        </div>
      </InvitationShell>
    </>
  );
}
