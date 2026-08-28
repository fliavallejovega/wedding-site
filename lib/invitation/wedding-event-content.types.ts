/** Future: per-event CMS overlay. NOT wired to wedding_content yet. */
export interface WeddingEventContentDraft {
  weddingEventId: string;
  keys: Record<string, string>;
}

export interface WeddingEventContentResolver {
  getEventContent(eventId: string): Promise<WeddingEventContentDraft | null>;
}

/** No-op stub until post-CMS audit migration. */
export const weddingEventContentResolver: WeddingEventContentResolver = {
  async getEventContent() {
    return null;
  },
};
