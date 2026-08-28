-- Una fila explícita por (invitado, evento activo); sin huérfanos de invitados borrados.

-- 1. Quitar participación de invitados soft-deleted
DELETE FROM public.guest_event_participation gep
USING public.guests g
WHERE gep.guest_id = g.id
  AND g.deleted_at IS NOT NULL;

-- 2. Fila faltante por evento activo (default: primario invited=true, no primario invited=false)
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
  we.is_primary,
  COALESCE(g.max_attendees, 1),
  CASE
    WHEN we.is_primary THEN COALESCE(g.invitation_status, 'pending')
    ELSE 'pending'
  END,
  CASE
    WHEN we.is_primary THEN COALESCE(g.number_of_attendees, 0)
    ELSE 0
  END
FROM public.guests g
CROSS JOIN public.wedding_events we
WHERE g.deleted_at IS NULL
  AND we.is_active = true
  AND NOT EXISTS (
    SELECT 1
    FROM public.guest_event_participation gep
    WHERE gep.guest_id = g.id
      AND gep.wedding_event_id = we.id
  )
ON CONFLICT (guest_id, wedding_event_id) DO NOTHING;
