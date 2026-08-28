-- Trazabilidad del evento destino en importaciones masivas.

ALTER TABLE public.guest_import_batches
  ADD COLUMN IF NOT EXISTS target_wedding_event_id uuid
    REFERENCES public.wedding_events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS guest_import_batches_target_event_idx
  ON public.guest_import_batches (target_wedding_event_id)
  WHERE target_wedding_event_id IS NOT NULL;
