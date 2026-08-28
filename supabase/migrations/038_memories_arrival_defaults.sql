-- ── 038: default arrival copy for Memories (parking + Uber) ─────────────────
-- Idempotent: si la clave ya existe (aunque vacía), solo rellena cuando no hay texto.

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, 'parking_info', 'El local cuenta con espacio de estacionamiento muy limitado.'
FROM public.invitation_types it
WHERE it.slug = 'invitation_type_a'
ON CONFLICT (invitation_type_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE trim(wedding_content.value) = '';

INSERT INTO public.wedding_content (invitation_type_id, key, value)
SELECT it.id, 'transportation_notes', 'Te recomendamos llegar en Uber o taxi.'
FROM public.invitation_types it
WHERE it.slug = 'invitation_type_a'
ON CONFLICT (invitation_type_id, key) DO UPDATE
SET value = EXCLUDED.value
WHERE trim(wedding_content.value) = '';
