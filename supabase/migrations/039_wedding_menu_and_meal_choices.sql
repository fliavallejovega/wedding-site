-- ── 039: menú del banquete + elecciones por persona ─────────────────────────

CREATE TABLE IF NOT EXISTS public.wedding_menu_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course text NOT NULL CHECK (course IN ('entrada', 'principal', 'postre')),
  diet text NOT NULL CHECK (diet IN ('standard', 'vegetarian')),
  option_index smallint NOT NULL CHECK (option_index IN (1, 2)),
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course, diet, option_index)
);

CREATE TABLE IF NOT EXISTS public.guest_meal_choices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id uuid NOT NULL REFERENCES public.guests(id) ON DELETE CASCADE,
  attendee_slot smallint NOT NULL DEFAULT 1 CHECK (attendee_slot >= 1),
  is_vegetarian boolean NOT NULL,
  entrada_option smallint NOT NULL CHECK (entrada_option IN (1, 2)),
  principal_option smallint NOT NULL CHECK (principal_option IN (1, 2)),
  postre_option smallint NOT NULL CHECK (postre_option IN (1, 2)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guest_id, attendee_slot)
);

CREATE INDEX IF NOT EXISTS guest_meal_choices_guest_id_idx
  ON public.guest_meal_choices (guest_id);

-- ── Seed placeholder menu (12 options) ──────────────────────────────────────

INSERT INTO public.wedding_menu_options (course, diet, option_index, label) VALUES
  ('entrada', 'standard', 1, 'Carpaccio de res'),
  ('entrada', 'standard', 2, 'Sopa criolla'),
  ('entrada', 'vegetarian', 1, 'Crema de verduras'),
  ('entrada', 'vegetarian', 2, 'Ensalada de la casa'),
  ('principal', 'standard', 1, 'Filete de res'),
  ('principal', 'standard', 2, 'Pollo al horno'),
  ('principal', 'vegetarian', 1, 'Risotto de hongos'),
  ('principal', 'vegetarian', 2, 'Pasta primavera'),
  ('postre', 'standard', 1, 'Tres leches'),
  ('postre', 'standard', 2, 'Cheesecake'),
  ('postre', 'vegetarian', 1, 'Mousse de chocolate'),
  ('postre', 'vegetarian', 2, 'Fruta de temporada')
ON CONFLICT (course, diet, option_index) DO NOTHING;

-- ── RLS helpers ─────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.viewer_owns_guest(p_guest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.guests g
    JOIN public.profiles p ON p.id = g.profile_id
    WHERE g.id = p_guest_id
      AND p.user_id = auth.uid()
      AND g.active = true
      AND g.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.viewer_can_manage_guest_meals(p_guest_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.viewer_owns_guest(p_guest_id)
    OR public.viewer_is_family_primary_of_guest(p_guest_id);
$$;

GRANT EXECUTE ON FUNCTION public.viewer_owns_guest(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.viewer_can_manage_guest_meals(uuid) TO authenticated;

-- ── RLS: wedding_menu_options ───────────────────────────────────────────────

ALTER TABLE public.wedding_menu_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wedding_menu_options: admin all" ON public.wedding_menu_options;
CREATE POLICY "wedding_menu_options: admin all"
  ON public.wedding_menu_options
  FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "wedding_menu_options: authenticated select" ON public.wedding_menu_options;
CREATE POLICY "wedding_menu_options: authenticated select"
  ON public.wedding_menu_options
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- ── RLS: guest_meal_choices ─────────────────────────────────────────────────

ALTER TABLE public.guest_meal_choices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guest_meal_choices: admin all" ON public.guest_meal_choices;
CREATE POLICY "guest_meal_choices: admin all"
  ON public.guest_meal_choices
  FOR ALL
  USING (get_my_role() = 'admin')
  WITH CHECK (get_my_role() = 'admin');

DROP POLICY IF EXISTS "guest_meal_choices: viewer select" ON public.guest_meal_choices;
CREATE POLICY "guest_meal_choices: viewer select"
  ON public.guest_meal_choices
  FOR SELECT
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_can_manage_guest_meals(guest_id)
  );

DROP POLICY IF EXISTS "guest_meal_choices: viewer insert" ON public.guest_meal_choices;
CREATE POLICY "guest_meal_choices: viewer insert"
  ON public.guest_meal_choices
  FOR INSERT
  WITH CHECK (
    get_my_role() = 'viewer'
    AND public.viewer_can_manage_guest_meals(guest_id)
  );

DROP POLICY IF EXISTS "guest_meal_choices: viewer update" ON public.guest_meal_choices;
CREATE POLICY "guest_meal_choices: viewer update"
  ON public.guest_meal_choices
  FOR UPDATE
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_can_manage_guest_meals(guest_id)
  )
  WITH CHECK (
    get_my_role() = 'viewer'
    AND public.viewer_can_manage_guest_meals(guest_id)
  );

DROP POLICY IF EXISTS "guest_meal_choices: viewer delete" ON public.guest_meal_choices;
CREATE POLICY "guest_meal_choices: viewer delete"
  ON public.guest_meal_choices
  FOR DELETE
  USING (
    get_my_role() = 'viewer'
    AND public.viewer_can_manage_guest_meals(guest_id)
  );
