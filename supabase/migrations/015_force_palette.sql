-- 015_force_palette.sql
-- Force-set the 5-color wedding palette in site_settings (upsert safe)

INSERT INTO public.site_settings (key, value)
VALUES
  ('primary_color',    '#6E7B63'),
  ('secondary_color',  '#545454'),
  ('accent_color',     '#96A493'),
  ('background_color', '#E4DED6'),
  ('divider_color',    '#A49C90')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Clear per-template overrides so they inherit the global palette
UPDATE public.site_settings
SET value = '{}'
WHERE key IN ('invitation_a_theme_config', 'invitation_b_theme_config');
