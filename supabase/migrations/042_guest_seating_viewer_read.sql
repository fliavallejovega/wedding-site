-- ── 042: viewer read own table assignment ───────────────────────────────────

DROP POLICY IF EXISTS "table_assignments: viewer select own" ON public.table_assignments;
CREATE POLICY "table_assignments: viewer select own"
  ON public.table_assignments
  FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_owns_guest(guest_id)
  );

DROP POLICY IF EXISTS "wedding_tables: viewer select assigned" ON public.wedding_tables;
CREATE POLICY "wedding_tables: viewer select assigned"
  ON public.wedding_tables
  FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND EXISTS (
      SELECT 1
      FROM public.table_assignments ta
      WHERE ta.table_id = wedding_tables.id
        AND public.viewer_owns_guest(ta.guest_id)
    )
  );
