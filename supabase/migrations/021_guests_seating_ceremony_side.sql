-- Icon novio/novia en el plano de mesas (ceremonia), separado de `guests.side` (lado familiar en import).

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS seating_ceremony_side text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_seating_ceremony_side_check'
  ) THEN
    ALTER TABLE guests
      ADD CONSTRAINT guests_seating_ceremony_side_check
        CHECK (seating_ceremony_side IS NULL OR seating_ceremony_side IN ('novio', 'novia'));
  END IF;
END $$;
