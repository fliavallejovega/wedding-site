-- ── 040: lectura del menú para invitados autenticados ───────────────────────
-- El catálogo del banquete es contenido público para cualquier usuario con sesión.

DROP POLICY IF EXISTS "wedding_menu_options: authenticated select" ON public.wedding_menu_options;
DROP POLICY IF EXISTS "wedding_menu_options: authenticated read" ON public.wedding_menu_options;

CREATE POLICY "wedding_menu_options: authenticated read"
  ON public.wedding_menu_options
  FOR SELECT
  TO authenticated
  USING (true);
