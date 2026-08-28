import { InvitationShell } from "./invitation-shell";
import { HeroSection } from "./sections/hero-section";
import { StorySection } from "./sections/story-section";
import { EventDetailsSection } from "./sections/event-details-section";
import { DressCodeSection } from "./sections/dress-code-section";
import { RsvpSection } from "./sections/rsvp-section";
import { GalleryPreviewSection } from "./sections/gallery-preview-section";
import { FinalMessageSection } from "./sections/final-message-section";
import { CountdownSection } from "./sections/countdown-section";
import { ItinerarySection } from "./sections/itinerary-section";
import { GiftSection } from "./sections/gift-section";
import { NotesSection } from "./sections/notes-section";
import { GuestExperienceRoot } from "./sections/guest-experience/guest-experience-root";
import { PerEventSections } from "./sections/per-event-sections";
import { MultiEventTabs } from "./sections/multi-event-tabs";
import { EventViewTracker } from "./sections/event-view-tracker";
import { hasGuestExperienceContent } from "@/lib/invitation/has-guest-experience-content";
import type { InvitationContent } from "@/modules/invitation/queries";
import type { ResolvedTheme } from "@/lib/theme/resolve";
import type { GuestRsvpState } from "@/types/database";
import type { EventGuestRsvpState } from "@/lib/wedding-events/types";

interface Props {
  content: InvitationContent;
  theme: ResolvedTheme;
  guestRsvp?: GuestRsvpState | null;
  eventRsvps?: EventGuestRsvpState[];
  /** Per-event resolved content keyed by wedding_event_id (multi-event mode). */
  eventContents?: Record<string, InvitationContent>;
}

export function InvitationTemplateA({
  content,
  theme,
  guestRsvp = null,
  eventRsvps = [],
  eventContents = {},
}: Props) {
  return (
    <InvitationShell content={content} theme={theme} partyAudioZone={false}>
      <InvitationBodyA
        content={content}
        theme={theme}
        guestRsvp={guestRsvp}
        eventRsvps={eventRsvps}
        eventContents={eventContents}
      />
    </InvitationShell>
  );
}

/**
 * Shared Part-1 body — used by both Template A and Template B.
 * Any visual change here is automatically reflected in both templates.
 *
 * Dividers are rendered conditionally so they don't stack when a section
 * returns null due to missing CMS content.
 */
export function InvitationBodyA({
  content,
  theme,
  guestRsvp = null,
  eventRsvps = [],
  eventContents = {},
}: Props) {
  const sp = { content, theme, variant: "a" as const };

  // Multi-event mode: each invited event gets its own resolved content for the
  // event-specific region (countdown + details + itinerary + dress code + RSVP).
  const invitedEvents = eventRsvps.filter((e) => e.invited);
  const multiEventMode = !!guestRsvp && invitedEvents.length > 0;

  // Pre-compute which optional sections have content
  const hasCeremony  = !!(content.venue_name || content.venue_address || content.ceremony_time);
  const hasCountdown = !!content.wedding_date;
  const gxScheduleRendered =
    content.guest_experience_enabled &&
    content.gx_schedule.some(
      (s) =>
        !!(s.title?.trim() || s.time?.trim() || s.description?.trim() || s.location?.trim())
    );
  const hasItinerary = !gxScheduleRendered && !!content.itinerary;
  const hasGxDressBlock =
    content.guest_experience_enabled &&
    (!!content.dress_code_title?.trim() ||
      !!content.dress_code_description?.trim() ||
      !!content.dress_code_notes?.trim() ||
      !!content.avoid_colors?.trim() ||
      content.dress_code_palette.length > 0 ||
      content.dress_code_gallery_urls.some((u) => u.trim()));
  const hasDressCode = !hasGxDressBlock && !!content.dress_code;
  const showGuestExperience = hasGuestExperienceContent(content);
  const hasNotes     = !!content.notes;
  const hasGift      = !!(content.gift_qr_url || content.gift_note);

  return (
    <>
      {/* 1 · Hero */}
      <HeroSection {...sp} />

      <div className="flex flex-col items-center">
        {/* 2 · Personal message + photo */}
        <StorySection {...sp} />

        {/* 3 · Countdown + calendar (global mode only; per-event mode moves it below) */}
        {!multiEventMode && hasCountdown && <><Divider theme={theme} /><CountdownSection {...sp} /></>}

        {showGuestExperience && (
          <>
            <Divider theme={theme} />
            <GuestExperienceRoot content={content} theme={theme} />
          </>
        )}

        {/* 4 · Event-specific region: tabs (≥2 events) or single block, each with
            its own countdown + details + itinerary + dress code + RSVP. */}
        {multiEventMode && (
          <>
            <Divider theme={theme} />
            {invitedEvents.length > 1 ? (
              <MultiEventTabs
                theme={theme}
                guestId={guestRsvp!.id}
                tabs={invitedEvents.map((ev) => ({
                  id: ev.weddingEventId,
                  label: ev.eventName,
                  node: (
                    <PerEventSections
                      content={eventContents[ev.weddingEventId] ?? content}
                      theme={theme}
                      variant="a"
                      guestId={guestRsvp!.id}
                      event={ev}
                    />
                  ),
                }))}
              />
            ) : (
              <>
                <EventViewTracker
                  weddingEventId={invitedEvents[0].weddingEventId}
                  guestId={guestRsvp!.id}
                />
                <PerEventSections
                  content={eventContents[invitedEvents[0].weddingEventId] ?? content}
                  theme={theme}
                  variant="a"
                  guestId={guestRsvp!.id}
                  event={invitedEvents[0]}
                />
              </>
            )}
          </>
        )}

        {/* 4b · Global ceremony / itinerary / dress code (global mode only) */}
        {!multiEventMode && hasCeremony && <><Divider theme={theme} /><EventDetailsSection {...sp} /></>}
        {!multiEventMode && hasItinerary && <><Divider theme={theme} /><ItinerarySection {...sp} /></>}
        {!multiEventMode && hasDressCode && <><Divider theme={theme} /><DressCodeSection {...sp} /></>}

        {/* 7 · Notes */}
        {hasNotes && <><Divider theme={theme} /><NotesSection {...sp} /></>}

        {/* 8 · Gallery */}
        <Divider theme={theme} />
        <GalleryPreviewSection {...sp} />

        {/* 9 · Gift QR */}
        {hasGift && <GiftSection {...sp} />}

        {/* 10 · RSVP (global mode only; per-event RSVP lives in the region above) */}
        {!multiEventMode && (
          <>
            <Divider theme={theme} />
            <RsvpSection {...sp} guestRsvp={guestRsvp} />
          </>
        )}

        {/* 11 · Closing */}
        <Divider theme={theme} />
        <FinalMessageSection {...sp} />
      </div>
    </>
  );
}

export function Divider({ theme }: { theme: ResolvedTheme }) {
  const ornaments = theme.tokens.ornaments;
  return (
    <div
      className="flex items-center justify-center w-full max-w-[180px] px-8 py-10"
      data-reveal-fade
    >
      {ornaments ? (
        <div className="flex items-center gap-3 w-full">
          <span
            className="flex-1 h-px"
            style={{ background: "linear-gradient(90deg, transparent, var(--divider))" }}
          />
          <span
            className="block rounded-full"
            style={{ width: 4, height: 4, backgroundColor: "var(--accent)" }}
          />
          <span
            className="flex-1 h-px"
            style={{ background: "linear-gradient(90deg, var(--divider), transparent)" }}
          />
        </div>
      ) : (
        <span
          className="block w-full h-px"
          style={{
            background:
              "linear-gradient(90deg, transparent, var(--divider) 50%, transparent)",
          }}
        />
      )}
    </div>
  );
}
