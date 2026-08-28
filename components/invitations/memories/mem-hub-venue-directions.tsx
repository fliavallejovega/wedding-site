"use client";

import { MapPin } from "lucide-react";
import { MapLinks } from "@/components/invitations/map-links";
import { formatHubTimelineTime } from "@/lib/guest-hub/hub-orden";
import type { InvitationContent } from "@/modules/invitation/queries";

type Props = {
  content: InvitationContent;
};

export function MemHubVenueDirections({ content }: Props) {
  const venueName = content.venue_name?.trim();
  const address = content.venue_address?.trim();
  const ceremonyTime = content.ceremony_time?.trim();
  const timeLabel = ceremonyTime ? formatHubTimelineTime(ceremonyTime) : "";

  const hasLocation =
    !!venueName ||
    !!address ||
    !!content.venue_lat?.trim() ||
    !!content.venue_lng?.trim() ||
    !!content.maps_url_override?.trim() ||
    !!content.waze_url_override?.trim() ||
    !!content.apple_maps_url_override?.trim();

  if (!hasLocation) return null;

  return (
    <div className="mem-hub-venue mx-auto mt-8 max-w-sm text-center">
      <div className="mem-hub-venue__ornament" aria-hidden />
      <p className="mem-hub-venue__kicker">Ceremonia</p>
      {venueName ? (
        <h2 className="mem-hub-venue__name">{venueName}</h2>
      ) : (
        <h2 className="mem-hub-venue__name">Lugar De La Boda</h2>
      )}
      {timeLabel ? <p className="mem-hub-venue__time">{timeLabel}</p> : null}
      {address ? <p className="mem-hub-venue__address">{address}</p> : null}
      <div className="mem-hub-venue__maps">
        <MapLinks
          address={address ?? venueName ?? ""}
          lat={content.venue_lat}
          lng={content.venue_lng}
          googleMapsUrlOverride={content.maps_url_override}
          appleMapsUrlOverride={content.apple_maps_url_override}
          wazeUrlOverride={content.waze_url_override}
          triggerLabel="Cómo Llegar"
          triggerVariant="hub"
          suppressReveal
        />
      </div>
      <p className="mem-hub-venue__maps-hint">
        <MapPin className="mem-hub-venue__maps-hint-icon" aria-hidden />
        Uber · Google Maps · Apple Maps · Waze
      </p>
    </div>
  );
}
