-- ── 043: descripción opcional en platos principales del menú ─────────────────

ALTER TABLE public.wedding_menu_options
  ADD COLUMN IF NOT EXISTS description text;
