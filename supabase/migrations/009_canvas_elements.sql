
-- ── 009: canvas element types on wedding_tables ─────────────────────────────

ALTER TABLE wedding_tables
  ADD COLUMN IF NOT EXISTS element_type text NOT NULL DEFAULT 'table';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'wedding_tables_element_type_check'
  ) THEN
    ALTER TABLE wedding_tables
      ADD CONSTRAINT wedding_tables_element_type_check
        CHECK (element_type IN (
          'table', 'stage', 'dance_floor', 'bar',
          'stairs', 'wall', 'column', 'space'
        ));
  END IF;
END $$;
