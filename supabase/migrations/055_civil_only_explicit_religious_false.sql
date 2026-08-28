-- Invitados solo a Civil: fila explícita invited=false en Religiosa evita el dual-read
-- que los contaría también en la boda primaria.

INSERT INTO public.guest_event_participation (
  guest_id,
  wedding_event_id,
  invited,
  max_attendees,
  rsvp_status,
  number_of_attendees
)
SELECT
  gep_civil.guest_id,
  we_primary.id,
  false,
  gep_civil.max_attendees,
  'pending',
  0
FROM public.guest_event_participation gep_civil
INNER JOIN public.wedding_events we_civil
  ON we_civil.id = gep_civil.wedding_event_id
  AND we_civil.is_active = true
  AND we_civil.is_primary = false
INNER JOIN public.wedding_events we_primary
  ON we_primary.is_active = true
  AND we_primary.is_primary = true
INNER JOIN public.guests g ON g.id = gep_civil.guest_id
WHERE gep_civil.invited = true
  AND g.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.guest_event_participation gep_rel
    WHERE gep_rel.guest_id = gep_civil.guest_id
      AND gep_rel.wedding_event_id = we_primary.id
  )
ON CONFLICT (guest_id, wedding_event_id) DO NOTHING;

-- Trazabilidad: import civil.xlsx → evento Civil
UPDATE public.guest_import_batches b
SET target_wedding_event_id = we.id
FROM public.wedding_events we
WHERE b.target_wedding_event_id IS NULL
  AND b.filename ILIKE '%civil%'
  AND we.slug = 'civil'
  AND we.is_active = true;
