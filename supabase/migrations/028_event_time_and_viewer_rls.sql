-- ============================================================
-- Multi-event gaps (additive): event_time + viewer SELECT RLS
-- Migration: 028_event_time_and_viewer_rls
-- ============================================================
-- ADDITIVE-ONLY. No drops, no destructive changes.
-- Closes audit gaps #1 (event_time) and #5 (viewer cannot read
-- wedding_events / guest_event_participation under flag ON).

-- ─── #1  wedding_events.event_time ──────────────────────────────────────────

ALTER TABLE public.wedding_events
  ADD COLUMN IF NOT EXISTS event_time text;

-- Backfill primary event time from Type A content (key='ceremony_time'),
-- only when empty. Mirrors the venue backfill in migration 026.
UPDATE public.wedding_events we
SET
  event_time = NULLIF(wc_time.value, ''),
  updated_at = now()
FROM public.invitation_types it
LEFT JOIN public.wedding_content wc_time
  ON wc_time.invitation_type_id = it.id AND wc_time.key = 'ceremony_time'
WHERE we.is_primary = true
  AND it.slug = 'invitation_type_a'
  AND we.event_time IS NULL;

-- ─── #5  Viewer read access (additive policies; admin policies untouched) ─────

-- Guests must be able to READ their own participation rows (they could only
-- UPDATE them before). Mirrors the USING clause of the existing
-- "guest_event_participation: viewer update own" policy from migration 026.
DROP POLICY IF EXISTS "guest_event_participation: viewer select own"
  ON public.guest_event_participation;

CREATE POLICY "guest_event_participation: viewer select own"
  ON public.guest_event_participation FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.guests g
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE g.id = guest_event_participation.guest_id
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
  );

-- Guests must be able to READ the active events they are invited to, so the
-- public invitation can render event details / tabs.
DROP POLICY IF EXISTS "wedding_events: viewer select invited"
  ON public.wedding_events;

CREATE POLICY "wedding_events: viewer select invited"
  ON public.wedding_events FOR SELECT
  USING (
    is_active = true
    AND EXISTS (
      SELECT 1
      FROM public.guest_event_participation gep
      JOIN public.guests g  ON g.id = gep.guest_id
      JOIN public.profiles p ON p.id = g.profile_id
      WHERE gep.wedding_event_id = wedding_events.id
        AND gep.invited = true
        AND p.user_id = auth.uid()
        AND g.active = true
        AND g.deleted_at IS NULL
    )
  );
