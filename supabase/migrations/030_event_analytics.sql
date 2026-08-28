-- ============================================================
-- Per-event analytics / tracking (additive)
-- Migration: 030_event_analytics
-- ============================================================
-- ADDITIVE-ONLY. Closes audit gap #8. Civil starts with 0 rows.
-- `kind` intentionally has NO rigid CHECK so new event types can be added
-- without a migration; validation lives in the app (lib/wedding-events/analytics.ts).

CREATE TABLE IF NOT EXISTS public.event_analytics (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  wedding_event_id uuid        NOT NULL REFERENCES public.wedding_events(id) ON DELETE CASCADE,
  guest_id         uuid        REFERENCES public.guests(id) ON DELETE SET NULL,
  kind             text        NOT NULL,
  metadata         jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_analytics_event_kind
  ON public.event_analytics (wedding_event_id, kind);

CREATE INDEX IF NOT EXISTS idx_event_analytics_event_created
  ON public.event_analytics (wedding_event_id, created_at);

ALTER TABLE public.event_analytics ENABLE ROW LEVEL SECURITY;

-- Admin: full read/write.
CREATE POLICY "event_analytics: admin all"
  ON public.event_analytics FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

-- Viewer: may INSERT tracking events only for events they are invited to, and
-- only attributing a guest_id of their own (or none). No SELECT for viewers.
CREATE POLICY "event_analytics: viewer insert invited"
  ON public.event_analytics FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.guest_event_participation gep
      JOIN public.guests g  ON g.id = gep.guest_id
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE gep.wedding_event_id = event_analytics.wedding_event_id
        AND gep.invited = true
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
    AND (
      event_analytics.guest_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.guests g2
        JOIN public.profiles p2 ON p2.id = g2.profile_id
        WHERE g2.id = event_analytics.guest_id
          AND p2.user_id = auth.uid()
      )
    )
  );
