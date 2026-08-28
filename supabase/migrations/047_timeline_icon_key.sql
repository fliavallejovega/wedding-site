-- Permite personalizar el icono de cada momento del día de forma independiente
-- del event_type. El componente guest lo lee primero; si es null usa el type map.
ALTER TABLE public.wedding_timeline_events
  ADD COLUMN IF NOT EXISTS icon_key text;
