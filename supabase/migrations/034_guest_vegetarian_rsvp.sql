-- ── 034: vegetarian attendee count on RSVP ───────────────────────────────────
-- How many confirmed attendees are vegetarian (0..number_of_attendees).

ALTER TABLE public.guests
  ADD COLUMN IF NOT EXISTS vegetarian_attendees smallint NOT NULL DEFAULT 0;

ALTER TABLE public.guest_event_participation
  ADD COLUMN IF NOT EXISTS vegetarian_attendees smallint NOT NULL DEFAULT 0;

ALTER TABLE public.guests
  ADD CONSTRAINT guests_vegetarian_attendees_range
  CHECK (vegetarian_attendees >= 0 AND vegetarian_attendees <= number_of_attendees);

ALTER TABLE public.guest_event_participation
  ADD CONSTRAINT guest_event_participation_vegetarian_attendees_range
  CHECK (vegetarian_attendees >= 0 AND vegetarian_attendees <= number_of_attendees);
