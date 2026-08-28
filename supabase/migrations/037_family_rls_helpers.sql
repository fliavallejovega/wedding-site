-- ── 037: fix infinite recursion in family-group RLS ─────────────────────────
-- Policies in 035/036 subquery public.guests inside guests RLS → recursion.
-- SECURITY DEFINER helpers bypass RLS for membership checks.

CREATE OR REPLACE FUNCTION public.viewer_is_family_primary_of_group(p_family_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.guests primary_g
    JOIN public.profiles p ON p.id = primary_g.profile_id
    WHERE primary_g.is_family_primary = true
      AND primary_g.family_group_id = p_family_group_id
      AND p.user_id = auth.uid()
      AND primary_g.active = true
      AND primary_g.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.viewer_is_family_primary_of_guest(p_guest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.guests member_g
    JOIN public.guests primary_g
      ON primary_g.family_group_id = member_g.family_group_id
    JOIN public.profiles p ON p.id = primary_g.profile_id
    WHERE member_g.id = p_guest_id
      AND member_g.family_group_id IS NOT NULL
      AND primary_g.is_family_primary = true
      AND p.user_id = auth.uid()
      AND primary_g.active = true
      AND primary_g.deleted_at IS NULL
      AND member_g.active = true
      AND member_g.deleted_at IS NULL
  );
$$;

GRANT EXECUTE ON FUNCTION public.viewer_is_family_primary_of_group(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.viewer_is_family_primary_of_guest(uuid) TO authenticated;

-- family_groups (035)
DROP POLICY IF EXISTS "family_groups: viewer select own group" ON public.family_groups;
CREATE POLICY "family_groups: viewer select own group"
  ON public.family_groups FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_is_family_primary_of_group(id)
  );

-- guests (036)
DROP POLICY IF EXISTS "guests: viewer select family group" ON public.guests;
CREATE POLICY "guests: viewer select family group"
  ON public.guests FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND public.viewer_is_family_primary_of_group(family_group_id)
  );

DROP POLICY IF EXISTS "guests: viewer primary update family rsvp" ON public.guests;
CREATE POLICY "guests: viewer primary update family rsvp"
  ON public.guests FOR UPDATE
  USING (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND public.viewer_is_family_primary_of_group(family_group_id)
  )
  WITH CHECK (
    get_my_role() = 'viewer'
    AND family_group_id IS NOT NULL
    AND public.viewer_is_family_primary_of_group(family_group_id)
  );

-- guest_event_participation (036)
DROP POLICY IF EXISTS "guest_event_participation: viewer select family" ON public.guest_event_participation;
CREATE POLICY "guest_event_participation: viewer select family"
  ON public.guest_event_participation FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_is_family_primary_of_guest(guest_id)
  );

DROP POLICY IF EXISTS "guest_event_participation: viewer primary update family" ON public.guest_event_participation;
CREATE POLICY "guest_event_participation: viewer primary update family"
  ON public.guest_event_participation FOR UPDATE
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_is_family_primary_of_guest(guest_id)
  )
  WITH CHECK (
    get_my_role() = 'viewer'
    AND public.viewer_is_family_primary_of_guest(guest_id)
  );
