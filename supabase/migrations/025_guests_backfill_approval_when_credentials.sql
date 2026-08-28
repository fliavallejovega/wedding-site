-- Guests created with username + Auth from the admin form were inserted without
-- approval_status = 'approved', so the UI showed "Pendiente" despite having access.
-- Align DB with reality: credentials imply admin-approved access.
UPDATE public.guests
SET
  approval_status = 'approved',
  active = true,
  approved_at = COALESCE(approved_at, now()),
  credentials_generated_at = COALESCE(credentials_generated_at, now())
WHERE deleted_at IS NULL
  AND approval_status = 'pending'
  AND profile_id IS NOT NULL
  AND username IS NOT NULL
  AND btrim(username) <> '';
