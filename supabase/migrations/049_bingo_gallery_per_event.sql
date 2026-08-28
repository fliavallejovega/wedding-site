-- 049: bingo y galería en vivo por wedding_event (multi-boda)

ALTER TABLE public.bingo_challenges
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE CASCADE;

ALTER TABLE public.gallery_images
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid REFERENCES public.wedding_events(id) ON DELETE SET NULL;

-- Backfill al evento primario
UPDATE public.bingo_challenges bc
SET wedding_event_id = we.id
FROM public.wedding_events we
WHERE we.is_primary = true
  AND bc.wedding_event_id IS NULL;

UPDATE public.gallery_images gi
SET wedding_event_id = we.id
FROM public.wedding_events we
WHERE we.is_primary = true
  AND gi.wedding_event_id IS NULL;

ALTER TABLE public.bingo_challenges
  ALTER COLUMN wedding_event_id SET NOT NULL;

ALTER TABLE public.bingo_challenges
  DROP CONSTRAINT IF EXISTS bingo_challenges_page_number_position_key;

ALTER TABLE public.bingo_challenges
  ADD CONSTRAINT bingo_challenges_event_page_position_key
  UNIQUE (wedding_event_id, page_number, position);

-- Copiar retos del evento primario al civil (si existe)
INSERT INTO public.bingo_challenges (wedding_event_id, page_number, position, text, is_active)
SELECT civil.id, bc.page_number, bc.position, bc.text, bc.is_active
FROM public.bingo_challenges bc
JOIN public.wedding_events primary_ev ON primary_ev.id = bc.wedding_event_id AND primary_ev.is_primary = true
JOIN public.wedding_events civil ON civil.slug = 'civil'
ON CONFLICT (wedding_event_id, page_number, position) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_bingo_challenges_wedding_event
  ON public.bingo_challenges (wedding_event_id);

CREATE INDEX IF NOT EXISTS idx_gallery_images_wedding_event
  ON public.gallery_images (wedding_event_id);
