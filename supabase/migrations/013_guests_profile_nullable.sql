-- ── 013: make guests.profile_id nullable ─────────────────────────────────────
-- Imported guests have no auth profile yet; profile_id is set on approval.

ALTER TABLE guests
  ALTER COLUMN profile_id DROP NOT NULL;
