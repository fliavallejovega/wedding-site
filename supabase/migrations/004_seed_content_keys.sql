-- 004_seed_content_keys.sql
-- Seeds the 8 new content keys (empty values) for both invitation types.
-- Existing keys are left untouched via ON CONFLICT DO NOTHING.

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT
  it.id,
  k.key,
  ''
FROM public.invitation_types AS it
CROSS JOIN (
  VALUES
    ('ceremony_time'),
    ('reception_venue'),
    ('reception_address'),
    ('reception_time'),
    ('dress_code'),
    ('closing_message'),
    ('cover_image_url'),
    ('audio_url')
) AS k(key)
ON CONFLICT (invitation_type_id, key) DO NOTHING;
