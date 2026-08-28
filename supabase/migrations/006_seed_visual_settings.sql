-- 006_seed_visual_settings.sql
-- Seeds visual / appearance configuration keys into site_settings.
-- ON CONFLICT DO NOTHING keeps existing customised values intact on re-run.

INSERT INTO public.site_settings (key, value)
VALUES
  -- Global palette
  ('primary_color',   '#262626'),
  ('secondary_color', '#525252'),
  ('accent_color',    '#c9a96e'),
  ('background_color','#faf9f7'),

  -- Typography
  ('font_heading', 'cormorant'),
  ('font_body',    'geist'),

  -- Audio
  ('music_enabled', 'true'),

  -- Gallery labels
  ('gallery_title',    'Galería'),
  ('gallery_subtitle', ''),

  -- Per-template JSON overrides (empty = use global defaults)
  ('invitation_a_theme_config', '{}'),
  ('invitation_b_theme_config', '{}')
ON CONFLICT (key) DO NOTHING;
