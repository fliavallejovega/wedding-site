import type { InvitationContent } from "@/lib/invitation/normalize-invitation-content";

export type ArrivalBlock = {
  id: "parking" | "valet" | "recommendations" | "transport";
  label: string;
  text: string;
};

/** Text blocks rendered inside the Memories «Cómo llegar» section. */
export function getArrivalBlocks(content: InvitationContent): ArrivalBlock[] {
  const blocks: ArrivalBlock[] = [];

  if (content.parking_info_enabled !== false && content.parking_info?.trim()) {
    blocks.push({
      id: "parking",
      label: "Estacionamiento",
      text: content.parking_info.trim(),
    });
  }

  if (content.valet_info?.trim()) {
    blocks.push({
      id: "valet",
      label: "Valet",
      text: content.valet_info.trim(),
    });
  }

  if (content.arrival_recommendations?.trim()) {
    blocks.push({
      id: "recommendations",
      label: "Recomendaciones",
      text: content.arrival_recommendations.trim(),
    });
  }

  if (
    content.transportation_notes_enabled !== false &&
    content.transportation_notes?.trim()
  ) {
    blocks.push({
      id: "transport",
      label: "Transporte",
      text: content.transportation_notes.trim(),
    });
  }

  return blocks;
}

export function hasArrivalTextContent(content: InvitationContent): boolean {
  return getArrivalBlocks(content).length > 0;
}

export function hasVenueExteriorContent(content: InvitationContent): boolean {
  return (
    content.venue_exterior_enabled !== false && Boolean(content.venue_image_url?.trim())
  );
}

export function hasArrivalInvitationContent(content: InvitationContent): boolean {
  return hasArrivalTextContent(content) || hasVenueExteriorContent(content);
}
