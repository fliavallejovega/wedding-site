-- Admin guest list filters and meal queries (performance)

CREATE INDEX IF NOT EXISTS idx_guests_deleted_created_at
  ON public.guests (deleted_at, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guests_active_confirmed_meals
  ON public.guests (invitation_status)
  WHERE deleted_at IS NULL AND active = true AND invitation_status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_guests_confirmation_notes_not_null
  ON public.guests (id)
  WHERE confirmation_notes IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_table_assignments_guest_id
  ON public.table_assignments (guest_id);
