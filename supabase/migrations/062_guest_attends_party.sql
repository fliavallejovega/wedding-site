-- ============================================================
-- Wedding Platform — "¿Asistes también a la fiesta?" (RSVP religiosa)
-- Migration: 062_guest_attends_party
-- ============================================================

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS attends_party boolean;

ALTER TABLE public.guest_event_participation
  ADD COLUMN IF NOT EXISTS attends_party boolean;
