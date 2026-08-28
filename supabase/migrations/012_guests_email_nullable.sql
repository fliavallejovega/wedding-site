-- ── 012: make guests.email nullable, keep unique only for non-null values ─────

-- Convert empty strings already in DB to NULL before changing constraint
UPDATE guests SET email = NULL WHERE email = '';

-- Drop the unique constraint (this also drops its backing index)
ALTER TABLE guests DROP CONSTRAINT IF EXISTS guests_email_key;

-- Drop NOT NULL
ALTER TABLE guests ALTER COLUMN email DROP NOT NULL;

-- Drop legacy plain index if it still exists
DROP INDEX IF EXISTS idx_guests_email;

-- Partial unique index: unique only when email is provided
CREATE UNIQUE INDEX IF NOT EXISTS guests_email_unique_notnull
  ON guests (email)
  WHERE email IS NOT NULL;
