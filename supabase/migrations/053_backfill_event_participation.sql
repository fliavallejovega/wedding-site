-- Completa filas de participación faltantes y repara invitados sin ningún evento activo.

-- 1. Fila en evento primario (Religiosa) para invitados activos sin participación
INSERT INTO public.guest_event_participation (
  guest_id,
  wedding_event_id,
  invited,
  max_attendees,
  rsvp_status,
  number_of_attendees
)
SELECT
  g.id,
  we.id,
  true,
  COALESCE(g.max_attendees, 1),
  COALESCE(g.invitation_status, 'pending'),
  COALESCE(g.number_of_attendees, 0)
FROM public.guests g
CROSS JOIN public.wedding_events we
WHERE g.deleted_at IS NULL
  AND g.active = true
  AND we.is_active = true
  AND we.is_primary = true
  AND NOT EXISTS (
    SELECT 1
    FROM public.guest_event_participation gep
    WHERE gep.guest_id = g.id
      AND gep.wedding_event_id = we.id
  )
ON CONFLICT (guest_id, wedding_event_id) DO NOTHING;

-- 2. Fila en eventos no primarios (Civil) con invited=false por defecto
INSERT INTO public.guest_event_participation (
  guest_id,
  wedding_event_id,
  invited,
  max_attendees,
  rsvp_status,
  number_of_attendees
)
SELECT
  g.id,
  we.id,
  false,
  COALESCE(g.max_attendees, 1),
  'pending',
  0
FROM public.guests g
CROSS JOIN public.wedding_events we
WHERE g.deleted_at IS NULL
  AND g.active = true
  AND we.is_active = true
  AND we.is_primary = false
  AND NOT EXISTS (
    SELECT 1
    FROM public.guest_event_participation gep
    WHERE gep.guest_id = g.id
      AND gep.wedding_event_id = we.id
  )
ON CONFLICT (guest_id, wedding_event_id) DO NOTHING;

-- 3. Reparar invitados sin ningún evento activo con invited=true
UPDATE public.guest_event_participation gep
SET
  invited = true,
  updated_at = now()
FROM public.guests g
INNER JOIN public.wedding_events we ON we.is_primary = true AND we.is_active = true
WHERE gep.guest_id = g.id
  AND gep.wedding_event_id = we.id
  AND g.deleted_at IS NULL
  AND g.active = true
  AND NOT EXISTS (
    SELECT 1
    FROM public.guest_event_participation gep2
    INNER JOIN public.wedding_events we2 ON we2.id = gep2.wedding_event_id
    WHERE gep2.guest_id = g.id
      AND we2.is_active = true
      AND gep2.invited = true
  );
