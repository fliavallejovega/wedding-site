-- Sincroniza guest_event_participation del evento primario cuando guests ya respondió
-- pero la fila de participación quedó en pending (RSVP legacy sin sync).

UPDATE public.guest_event_participation gep
SET
  rsvp_status = g.invitation_status,
  number_of_attendees = g.number_of_attendees,
  vegetarian_attendees = COALESCE(g.vegetarian_attendees, 0),
  is_vegetarian = g.is_vegetarian,
  confirmation_notes = g.confirmation_notes,
  confirmed_at = g.confirmed_at,
  declined_at = g.declined_at,
  updated_at = now()
FROM public.guests g
INNER JOIN public.wedding_events we ON we.is_primary = true
WHERE gep.guest_id = g.id
  AND gep.wedding_event_id = we.id
  AND g.deleted_at IS NULL
  AND g.active = true
  AND gep.invited = true
  AND gep.rsvp_status = 'pending'
  AND g.invitation_status IN ('confirmed', 'declined');
