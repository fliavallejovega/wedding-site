-- Memories CMS: photo slots per invitation section + idempotent content seed

-- ─── invitation_photos.memories_section ─────────────────────────────────────

ALTER TABLE public.invitation_photos
  ADD COLUMN IF NOT EXISTS memories_section text
  CHECK (
    memories_section IS NULL
    OR memories_section IN ('hero', 'torn_a', 'torn_b', 'rsvp')
  );

CREATE INDEX IF NOT EXISTS invitation_photos_memories_section_idx
  ON public.invitation_photos (invitation_type_id, memories_section, display_order);

-- Backfill by display_order (only rows without a section yet)
UPDATE public.invitation_photos ip
SET memories_section = CASE
  WHEN ip.display_order BETWEEN 0 AND 2 THEN 'hero'
  WHEN ip.display_order BETWEEN 3 AND 4 THEN 'torn_a'
  WHEN ip.display_order BETWEEN 5 AND 6 THEN 'torn_b'
  WHEN ip.display_order >= 7 THEN 'rsvp'
  ELSE 'hero'
END
WHERE ip.memories_section IS NULL;

-- ─── Seed wedding_content (Type A) — only when empty ────────────────────────

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, seed.key, seed.value
FROM public.invitation_types it
CROSS JOIN (
  VALUES
    ('wedding_kind', 'religiosa'),
    (
      'memories_love_message',
      'Desde que nuestros caminos se cruzaron, supimos que la vida tenía preparado algo especial para nosotros. Hoy queremos compartir contigo ese sueño hecho realidad: nuestra boda religiosa, símbolo del amor, la confianza y la felicidad que hemos construido juntos.'
    ),
    ('bride_parent_1', 'Berlizabeth Ramos'),
    ('bride_parent_2', 'Jaime Vega'),
    ('groom_parent_1', 'Javier Vallejo'),
    ('groom_parent_2', 'Piedad Mendoza'),
    (
      'dress_code_description',
      'Para nuestra boda religiosa hemos elegido esta paleta. Te invitamos con cariño a inspirarte en estos colores para tu vestimenta y acompañarnos ese día.'
    ),
    (
      'dress_code_palette_json',
      '[{"hex":"#6E1F2E","label":"Vino"},{"hex":"#4F3B2B","label":"Café"},{"hex":"#5C6A4E","label":"Olivo"},{"hex":"#6E8543","label":"Verde"},{"hex":"#98A589","label":"Sage"},{"hex":"#C68B6F","label":"Terracota"},{"hex":"#D9C4B1","label":"Arena"},{"hex":"#CBC3C0","label":"Taupe"}]'
    ),
    (
      'gift_note',
      'Tu presencia es nuestro mejor regalo. Si deseas tener un detalle con nosotros, lo recibiremos con mucho cariño en una lluvia de sobres. ¡Todo suma!'
    )
) AS seed(key, value)
WHERE it.slug = 'invitation_type_a'
ON CONFLICT (invitation_type_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE wedding_content.value IS NULL OR trim(wedding_content.value) = '';

-- Ceremony fields from wedding_events → Type A (when empty)
INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, mapped.key, mapped.value
FROM public.invitation_types it
CROSS JOIN public.wedding_events we
CROSS JOIN LATERAL (
  VALUES
    ('ceremony_time', COALESCE(NULLIF(we.event_time, ''), '')),
    ('venue_name', COALESCE(NULLIF(we.venue_name, ''), '')),
    ('venue_address', COALESCE(NULLIF(we.venue_address, ''), '')),
    ('venue_lat', COALESCE(we.venue_latitude::text, '')),
    ('venue_lng', COALESCE(we.venue_longitude::text, ''))
) AS mapped(key, value)
WHERE it.slug = 'invitation_type_a'
  AND we.slug = 'religious'
  AND mapped.value <> ''
ON CONFLICT (invitation_type_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE wedding_content.value IS NULL OR trim(wedding_content.value) = '';

-- ─── Seed wedding_content (Type B party) — only when empty ──────────────────

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, seed.key, seed.value
FROM public.invitation_types it
CROSS JOIN (
  VALUES
    ('reception_venue', 'Casa Jaguar'),
    ('reception_time', '8:30 pm'),
    ('reception_address', 'casa jaguar'),
    ('party_enabled', 'true')
) AS seed(key, value)
WHERE it.slug = 'invitation_type_b'
ON CONFLICT (invitation_type_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE wedding_content.value IS NULL OR trim(wedding_content.value) = '';

-- ─── site_settings: preset memories (when empty) ────────────────────────────

INSERT INTO public.site_settings (key, value)
VALUES ('invitation_style_preset', 'memories')
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value
WHERE site_settings.value IS NULL OR trim(site_settings.value) = '';

-- ─── wedding_event_content overlay (religious) from wedding_events ──────────

INSERT INTO public.wedding_event_content (wedding_event_id, key, value)
SELECT we.id, mapped.key, mapped.value
FROM public.wedding_events we
CROSS JOIN LATERAL (
  VALUES
    ('ceremony_time', COALESCE(NULLIF(we.event_time, ''), '')),
    ('venue_name', COALESCE(NULLIF(we.venue_name, ''), '')),
    ('venue_address', COALESCE(NULLIF(we.venue_address, ''), '')),
    ('venue_lat', COALESCE(we.venue_latitude::text, '')),
    ('venue_lng', COALESCE(we.venue_longitude::text, ''))
) AS mapped(key, value)
WHERE we.slug = 'religious'
  AND mapped.value <> ''
ON CONFLICT (wedding_event_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE wedding_event_content.value IS NULL OR trim(wedding_event_content.value) = '';
