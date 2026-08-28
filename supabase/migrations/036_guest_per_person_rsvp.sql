-- ── 036: per-person vegetarian + family primary RLS ─────────────────────────

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS is_vegetarian boolean;

ALTER TABLE public.guest_event_participation
  ADD COLUMN IF NOT EXISTS is_vegetarian boolean;

-- Backfill is_vegetarian from legacy aggregate count (solo invitado)
UPDATE public.guests
SET is_vegetarian = true
WHERE invitation_status = 'confirmed'
  AND vegetarian_attendees > 0
  AND is_vegetarian IS NULL;

UPDATE public.guest_event_participation gep
SET is_vegetarian = true
FROM public.guests g
WHERE gep.guest_id = g.id
  AND gep.rsvp_status = 'confirmed'
  AND gep.vegetarian_attendees > 0
  AND gep.is_vegetarian IS NULL;

-- At most one primary per family group
CREATE UNIQUE INDEX IF NOT EXISTS guests_one_primary_per_family
  ON public.guests (family_group_id)
  WHERE is_family_primary = true AND family_group_id IS NOT NULL;

-- ── RLS: primary can read/update family members ─────────────────────────────

DROP POLICY IF EXISTS "guests: viewer select family group" ON public.guests;
CREATE POLICY "guests: viewer select family group"
  ON public.guests FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.guests primary_g
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE primary_g.is_family_primary = true
        AND primary_g.family_group_id = guests.family_group_id
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "guests: viewer primary update family rsvp" ON public.guests;
CREATE POLICY "guests: viewer primary update family rsvp"
  ON public.guests FOR UPDATE
  USING (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.guests primary_g
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE primary_g.is_family_primary = true
        AND primary_g.family_group_id = guests.family_group_id
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
    )
  )
  WITH CHECK (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.guests primary_g
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE primary_g.is_family_primary = true
        AND primary_g.family_group_id = guests.family_group_id
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "guest_event_participation: viewer select family" ON public.guest_event_participation;
CREATE POLICY "guest_event_participation: viewer select family"
  ON public.guest_event_participation FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.guests member_g
      JOIN public.guests primary_g ON primary_g.family_group_id = member_g.family_group_id
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE member_g.id = guest_event_participation.guest_id
        AND primary_g.is_family_primary = true
        AND member_g.family_group_id IS NOT NULL
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
        AND member_g.active = true
        AND member_g.deleted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "guest_event_participation: viewer primary update family" ON public.guest_event_participation;
CREATE POLICY "guest_event_participation: viewer primary update family"
  ON public.guest_event_participation FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.guests member_g
      JOIN public.guests primary_g ON primary_g.family_group_id = member_g.family_group_id
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE member_g.id = guest_event_participation.guest_id
        AND primary_g.is_family_primary = true
        AND member_g.family_group_id IS NOT NULL
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
        AND member_g.active = true
        AND member_g.deleted_at IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.guests member_g
      JOIN public.guests primary_g ON primary_g.family_group_id = member_g.family_group_id
      JOIN public.profiles p ON p.id = primary_g.profile_id
      WHERE member_g.id = guest_event_participation.guest_id
        AND primary_g.is_family_primary = true
        AND member_g.family_group_id IS NOT NULL
        AND p.user_id = auth.uid()
        AND primary_g.active = true
        AND primary_g.deleted_at IS NULL
        AND member_g.active = true
        AND member_g.deleted_at IS NULL
    )
  );
