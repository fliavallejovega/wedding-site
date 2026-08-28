-- 016_reception_rsvp.sql
-- Add reception-party RSVP fields to guests table (Template B only)

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS reception_rsvp_status text NOT NULL DEFAULT 'pending'
    CHECK (reception_rsvp_status IN ('pending', 'confirmed', 'declined')),
  ADD COLUMN IF NOT EXISTS reception_attendees integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reception_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reception_declined_at  timestamptz;
