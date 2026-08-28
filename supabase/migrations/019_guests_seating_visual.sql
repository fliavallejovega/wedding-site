-- Guest profile fields for seating canvas (gender, avatar, dietary)
-- Optional JSON prefs for table canvas layout (compact, spacing)

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS gender text NOT NULL DEFAULT 'unspecified',
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS avatar_style text,
  ADD COLUMN IF NOT EXISTS dietary_notes text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'guests_gender_check'
  ) THEN
    ALTER TABLE public.guests
      ADD CONSTRAINT guests_gender_check
      CHECK (gender IN ('male', 'female', 'child', 'unspecified'));
  END IF;
END $$;

ALTER TABLE public.wedding_tables
  ADD COLUMN IF NOT EXISTS seating_canvas_prefs jsonb;

COMMENT ON COLUMN public.wedding_tables.seating_canvas_prefs IS 'Optional UI: { "compact": bool, "spacing": number }';
