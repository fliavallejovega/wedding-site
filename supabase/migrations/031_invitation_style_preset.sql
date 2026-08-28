-- 031_invitation_style_preset.sql
-- Adds the selectable style preset that drives the invitation's whole look
-- (palette, typography, textures, motion). See lib/theme/presets.ts.
-- Allowed values: 'modern_luxury' (default) | 'editorial_vogue' | 'old_money'.
-- ON CONFLICT DO NOTHING keeps any existing choice intact on re-run.

INSERT INTO public.site_settings (key, value)
VALUES
  ('invitation_style_preset', 'modern_luxury')
ON CONFLICT (key) DO NOTHING;
