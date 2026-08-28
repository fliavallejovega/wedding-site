/**
 * @deprecated Import from `@/modules/invitations/content-schema` for new code.
 */
import {
  WEDDING_CONTENT_KEYS_TYPE_A,
  WEDDING_CONTENT_KEYS_TYPE_B,
  getPersistedKeysForTypeSlug,
  type InvitationTypeSlug,
} from "@/modules/invitations/content-schema";

export { getPersistedKeysForTypeSlug };

export const PART_B_EXCLUSIVE_KEYS = WEDDING_CONTENT_KEYS_TYPE_B;

export type PartBExclusiveKey = (typeof PART_B_EXCLUSIVE_KEYS)[number];

/** All keys that may appear on Type A rows (used for tooling / legacy). */
export const CONTENT_KEYS = [...WEDDING_CONTENT_KEYS_TYPE_A] as const;

export type ContentKey = (typeof CONTENT_KEYS)[number];

export function getContentKeysForSlug(typeSlug: string): readonly string[] {
  return getPersistedKeysForTypeSlug(typeSlug as InvitationTypeSlug);
}
