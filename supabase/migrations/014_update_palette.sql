-- 014_update_palette.sql
-- Apply the wedding colour palette as new defaults for existing site_settings rows
-- and add the new divider_color key.

UPDATE public.site_settings SET value = '#6E7B63' WHERE key = 'primary_color';
UPDATE public.site_settings SET value = '#545454' WHERE key = 'secondary_color';
UPDATE public.site_settings SET value = '#96A493' WHERE key = 'accent_color';
UPDATE public.site_settings SET value = '#E4DED6' WHERE key = 'background_color';

INSERT INTO public.site_settings (key, value)
  VALUES ('divider_color', '#A49C90')
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- Reset per-template JSON overrides so they inherit the new global defaults
UPDATE public.site_settings SET value = '{}' WHERE key IN (
  'invitation_a_theme_config',
  'invitation_b_theme_config'
);
