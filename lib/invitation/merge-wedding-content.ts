import { MUSIC_GLOBAL_KEYS } from "@/modules/invitations/content-schema";

export type WeddingContentMergeRow = { key: string; value: string | null };

/**
 * Part 1 (type A) rows first, then type B overlay. For type B, overlay rows that
 * clear a global music key with an empty string are skipped so they do not wipe
 * values from part 1 (e.g. orphan `audio_url` from seed 004).
 */
export function mergePart1AndTypeBOverlay(
  part1Rows: WeddingContentMergeRow[],
  typeBOverlayRows: WeddingContentMergeRow[],
  isTypeB: boolean
): WeddingContentMergeRow[] {
  if (!isTypeB) {
    return [...part1Rows, ...typeBOverlayRows];
  }
  const filteredOverlay = typeBOverlayRows.filter((row) => {
    const v = (row.value ?? "").trim();
    if (v !== "") return true;
    return !MUSIC_GLOBAL_KEYS.has(row.key);
  });
  return [...part1Rows, ...filteredOverlay];
}
