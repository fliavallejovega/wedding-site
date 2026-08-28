-- ============================================================
-- Wedding Platform — Multi-event architecture (additive)
-- Migration: 026_wedding_events_and_participation
-- ============================================================

-- ─── wedding_events ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.wedding_events (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            text        NOT NULL UNIQUE,
  name            text        NOT NULL,
  description     text,
  event_type      text        NOT NULL DEFAULT 'other',
  event_date      date,
  venue_name      text,
  venue_address   text,
  venue_latitude  numeric,
  venue_longitude numeric,
  sort_order      integer     NOT NULL DEFAULT 0,
  is_primary      boolean     NOT NULL DEFAULT false,
  is_active       boolean     NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS wedding_events_one_primary_idx
  ON public.wedding_events (is_primary)
  WHERE is_primary = true;

CREATE TRIGGER trg_wedding_events_updated_at
  BEFORE UPDATE ON public.wedding_events
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE public.wedding_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wedding_events: admin all"
  ON public.wedding_events FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- Seed events (idempotent)
INSERT INTO public.wedding_events (slug, name, event_type, sort_order, is_primary, is_active)
VALUES
  ('religious', 'Religiosa', 'ceremony', 0, true, true),
  ('civil', 'Civil', 'civil', 1, false, true)
ON CONFLICT (slug) DO NOTHING;

-- Backfill primary metadata from site_settings / wedding_content (only when empty)
UPDATE public.wedding_events we
SET
  event_date = COALESCE(we.event_date, NULLIF(ss.value, '')::date),
  updated_at = now()
FROM public.site_settings ss
WHERE we.is_primary = true
  AND ss.key = 'wedding_date'
  AND we.event_date IS NULL
  AND ss.value ~ '^\d{4}-\d{2}-\d{2}';

UPDATE public.wedding_events we
SET
  venue_name = COALESCE(we.venue_name, NULLIF(wc_name.value, '')),
  venue_address = COALESCE(we.venue_address, NULLIF(wc_addr.value, '')),
  venue_latitude = COALESCE(we.venue_latitude, NULLIF(wc_lat.value, '')::numeric),
  venue_longitude = COALESCE(we.venue_longitude, NULLIF(wc_lng.value, '')::numeric),
  updated_at = now()
FROM public.invitation_types it
LEFT JOIN public.wedding_content wc_name
  ON wc_name.invitation_type_id = it.id AND wc_name.key = 'venue_name'
LEFT JOIN public.wedding_content wc_addr
  ON wc_addr.invitation_type_id = it.id AND wc_addr.key = 'venue_address'
LEFT JOIN public.wedding_content wc_lat
  ON wc_lat.invitation_type_id = it.id AND wc_lat.key = 'venue_lat'
LEFT JOIN public.wedding_content wc_lng
  ON wc_lng.invitation_type_id = it.id AND wc_lng.key = 'venue_lng'
WHERE we.is_primary = true
  AND it.slug = 'invitation_type_a';

-- ─── guest_event_participation ──────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.guest_event_participation (
  id                  uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id            uuid        NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  wedding_event_id    uuid        NOT NULL REFERENCES public.wedding_events(id) ON DELETE CASCADE,
  invited             boolean     NOT NULL DEFAULT true,
  max_attendees       integer     NOT NULL DEFAULT 1,
  rsvp_status         text        NOT NULL DEFAULT 'pending'
                                  CHECK (rsvp_status IN ('pending', 'confirmed', 'declined')),
  number_of_attendees integer     NOT NULL DEFAULT 0,
  confirmation_notes  text,
  confirmed_at        timestamptz,
  declined_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guest_id, wedding_event_id),
  CONSTRAINT guest_event_participation_attendees_nonneg
    CHECK (number_of_attendees >= 0),
  CONSTRAINT guest_event_participation_attendees_max
    CHECK (number_of_attendees <= max_attendees)
);

CREATE INDEX IF NOT EXISTS idx_guest_event_participation_event
  ON public.guest_event_participation (wedding_event_id);

CREATE INDEX IF NOT EXISTS idx_guest_event_participation_guest
  ON public.guest_event_participation (guest_id);

CREATE TRIGGER trg_guest_event_participation_updated_at
  BEFORE UPDATE ON public.guest_event_participation
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE public.guest_event_participation ENABLE ROW LEVEL SECURITY;

CREATE POLICY "guest_event_participation: admin all"
  ON public.guest_event_participation FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

CREATE POLICY "guest_event_participation: viewer update own"
  ON public.guest_event_participation FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.guests g
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE g.id = guest_event_participation.guest_id
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.guests g
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE g.id = guest_event_participation.guest_id
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
  );

-- Backfill participation for PRIMARY event only (Religiosa)
INSERT INTO public.guest_event_participation (
  guest_id,
  wedding_event_id,
  invited,
  max_attendees,
  rsvp_status,
  number_of_attendees,
  confirmation_notes,
  confirmed_at,
  declined_at
)
SELECT
  g.id,
  pe.id,
  true,
  g.max_attendees,
  g.invitation_status,
  g.number_of_attendees,
  g.confirmation_notes,
  g.confirmed_at,
  g.declined_at
FROM public.guests g
CROSS JOIN public.wedding_events pe
WHERE pe.is_primary = true
  AND g.active = true
  AND g.deleted_at IS NULL
ON CONFLICT (guest_id, wedding_event_id) DO NOTHING;

-- ─── wedding_event_id columns (nullable; backfill in later migrations) ───────

ALTER TABLE public.wedding_tables
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE CASCADE;

ALTER TABLE public.table_assignments
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE CASCADE;

ALTER TABLE public.wedding_timeline_events
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_budget_items
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_payments
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_purchases
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_vendors
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_tasks
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_documents
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

ALTER TABLE public.wedding_notes
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_wedding_tables_event ON public.wedding_tables (wedding_event_id);
CREATE INDEX IF NOT EXISTS idx_table_assignments_event ON public.table_assignments (wedding_event_id);
CREATE INDEX IF NOT EXISTS idx_wedding_timeline_events_event ON public.wedding_timeline_events (wedding_event_id);
CREATE INDEX IF NOT EXISTS idx_wedding_budget_items_event ON public.wedding_budget_items (wedding_event_id);
