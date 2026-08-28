-- ── 010: family_group on guests ──────────────────────────────────────────────

ALTER TABLE guests
  ADD COLUMN IF NOT EXISTS family_group text;

CREATE INDEX IF NOT EXISTS guests_family_group_idx ON guests (family_group);
