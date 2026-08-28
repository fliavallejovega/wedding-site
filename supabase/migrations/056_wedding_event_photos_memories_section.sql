-- ── 056: fotos por evento con slots de sección (memories) ───────────────────
-- Permite que cada evento (civil / religiosa) tenga sus propias fotos por slot
-- del diseño Memories (hero, torn_a, torn_b, rsvp), igual que invitation_photos.

ALTER TABLE public.wedding_event_photos
  ADD COLUMN IF NOT EXISTS memories_section text
  CHECK (
    memories_section IS NULL
    OR memories_section IN ('hero', 'torn_a', 'torn_b', 'rsvp')
  );

CREATE INDEX IF NOT EXISTS wedding_event_photos_memories_section_idx
  ON public.wedding_event_photos (wedding_event_id, memories_section, display_order);
