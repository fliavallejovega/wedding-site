-- ── 007: extend guests for username auth + RSVP ──────────────────────────────

-- New columns
ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS username            text,
  ADD COLUMN IF NOT EXISTS technical_email     text,
  ADD COLUMN IF NOT EXISTS invitation_status   text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS confirmed_at        timestamptz,
  ADD COLUMN IF NOT EXISTS declined_at         timestamptz,
  ADD COLUMN IF NOT EXISTS confirmation_notes  text,
  ADD COLUMN IF NOT EXISTS number_of_attendees integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS max_attendees       integer NOT NULL DEFAULT 1;

-- Unique indexes (partial — only for non-deleted rows with values set)
CREATE UNIQUE INDEX IF NOT EXISTS idx_guests_username
  ON guests (username)
  WHERE deleted_at IS NULL AND username IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_guests_technical_email
  ON guests (technical_email)
  WHERE technical_email IS NOT NULL;

-- Constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_username_lowercase'
  ) THEN
    ALTER TABLE guests
      ADD CONSTRAINT guests_username_lowercase
        CHECK (username = lower(username));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_invitation_status_check'
  ) THEN
    ALTER TABLE guests
      ADD CONSTRAINT guests_invitation_status_check
        CHECK (invitation_status IN ('pending', 'confirmed', 'declined'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_attendees_non_negative'
  ) THEN
    ALTER TABLE guests
      ADD CONSTRAINT guests_attendees_non_negative
        CHECK (number_of_attendees >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_attendees_max_check'
  ) THEN
    ALTER TABLE guests
      ADD CONSTRAINT guests_attendees_max_check
        CHECK (number_of_attendees <= max_attendees);
  END IF;
END $$;

-- RLS: viewer can update own RSVP fields
-- Column-level restriction is enforced at the application layer (server action).
DROP POLICY IF EXISTS "guests: viewer can update own rsvp" ON guests;

CREATE POLICY "guests: viewer can update own rsvp"
  ON guests FOR UPDATE
  USING (
    profile_id = (SELECT id FROM profiles WHERE user_id = auth.uid())
    AND get_my_role() = 'viewer'
  );
