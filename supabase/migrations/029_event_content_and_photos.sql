-- ============================================================
-- Per-event CMS content + galleries (additive)
-- Migration: 029_event_content_and_photos
-- ============================================================
-- ADDITIVE-ONLY. No drops. Closes audit gaps #2 and #3.
-- Civil starts EMPTY: no seed of content/photos. Religiosa inherits
-- global content at runtime via fallback (NOT by copy).

-- ─── wedding_event_content ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.wedding_event_content (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_event_id uuid        NOT NULL REFERENCES public.wedding_events(id) ON DELETE CASCADE,
  key              text        NOT NULL,
  value            text        NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (wedding_event_id, key)
);

CREATE INDEX IF NOT EXISTS idx_wedding_event_content_event
  ON public.wedding_event_content (wedding_event_id);

CREATE TRIGGER trg_wedding_event_content_updated_at
  BEFORE UPDATE ON public.wedding_event_content
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE public.wedding_event_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wedding_event_content: admin all"
  ON public.wedding_event_content FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- Viewer reads content only for events they are invited to.
CREATE POLICY "wedding_event_content: viewer select invited"
  ON public.wedding_event_content FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.guest_event_participation gep
      JOIN public.guests g  ON g.id = gep.guest_id
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE gep.wedding_event_id = wedding_event_content.wedding_event_id
        AND gep.invited = true
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
  );

-- ─── wedding_event_photos ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.wedding_event_photos (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_event_id uuid        NOT NULL REFERENCES public.wedding_events(id) ON DELETE CASCADE,
  url              text        NOT NULL,
  caption          text,
  display_order    integer     NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wedding_event_photos_event
  ON public.wedding_event_photos (wedding_event_id);

ALTER TABLE public.wedding_event_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wedding_event_photos: admin all"
  ON public.wedding_event_photos FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- Public read (mirrors invitation_photos): galleries are not sensitive.
CREATE POLICY "wedding_event_photos: public read"
  ON public.wedding_event_photos FOR SELECT
  USING (true);
