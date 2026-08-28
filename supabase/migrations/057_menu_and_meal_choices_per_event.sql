-- ── 057: menú del banquete y elecciones de menú independientes por evento ────
-- Civil y Religiosa pueden ofrecer platos distintos. Cada invitado elige menú
-- por evento al que asiste (antes una sola elección global se sobrescribía
-- entre eventos). Backfill: todo lo existente pertenece al evento primario
-- (Religiosa) y el menú se copia al resto de eventos activos como punto de
-- partida editable.

-- ── wedding_menu_options ────────────────────────────────────────────────────

ALTER TABLE public.wedding_menu_options
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid
  REFERENCES public.wedding_events(id) ON DELETE CASCADE;

-- Quita la restricción única antigua (sin evento) ANTES de copiar el menú a
-- otros eventos: copiar los mismos (course, diet, option_index) a la Civil
-- chocaría con ella.
ALTER TABLE public.wedding_menu_options
  DROP CONSTRAINT IF EXISTS wedding_menu_options_course_diet_option_index_key;

-- Backfill filas existentes al evento primario.
UPDATE public.wedding_menu_options mo
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND mo.wedding_event_id IS NULL;

-- Copia el menú del evento primario a los demás eventos activos (idempotente:
-- solo inserta cuando el evento destino aún no tiene esa fila).
INSERT INTO public.wedding_menu_options
  (wedding_event_id, course, diet, option_index, label, description)
SELECT
  ev.id, mo.course, mo.diet, mo.option_index, mo.label, mo.description
FROM public.wedding_menu_options mo
JOIN public.wedding_events pe ON pe.id = mo.wedding_event_id AND pe.is_primary = true
CROSS JOIN public.wedding_events ev
WHERE ev.is_primary = false
  AND ev.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM public.wedding_menu_options x
    WHERE x.wedding_event_id = ev.id
      AND x.course = mo.course
      AND x.diet = mo.diet
      AND x.option_index = mo.option_index
  );

ALTER TABLE public.wedding_menu_options
  ALTER COLUMN wedding_event_id SET NOT NULL;

ALTER TABLE public.wedding_menu_options
  DROP CONSTRAINT IF EXISTS wedding_menu_options_event_course_diet_option_index_key;
ALTER TABLE public.wedding_menu_options
  ADD CONSTRAINT wedding_menu_options_event_course_diet_option_index_key
    UNIQUE (wedding_event_id, course, diet, option_index);

CREATE INDEX IF NOT EXISTS wedding_menu_options_event_idx
  ON public.wedding_menu_options (wedding_event_id);

-- ── guest_meal_choices ──────────────────────────────────────────────────────

ALTER TABLE public.guest_meal_choices
  ADD COLUMN IF NOT EXISTS wedding_event_id uuid
  REFERENCES public.wedding_events(id) ON DELETE CASCADE;

-- Backfill: las elecciones existentes pertenecen al evento primario.
UPDATE public.guest_meal_choices mc
SET wedding_event_id = pe.id
FROM public.wedding_events pe
WHERE pe.is_primary = true
  AND mc.wedding_event_id IS NULL;

ALTER TABLE public.guest_meal_choices
  ALTER COLUMN wedding_event_id SET NOT NULL;

ALTER TABLE public.guest_meal_choices
  DROP CONSTRAINT IF EXISTS guest_meal_choices_guest_id_attendee_slot_key;

ALTER TABLE public.guest_meal_choices
  DROP CONSTRAINT IF EXISTS guest_meal_choices_guest_slot_event_key;
ALTER TABLE public.guest_meal_choices
  ADD CONSTRAINT guest_meal_choices_guest_slot_event_key
    UNIQUE (guest_id, attendee_slot, wedding_event_id);

CREATE INDEX IF NOT EXISTS guest_meal_choices_event_idx
  ON public.guest_meal_choices (wedding_event_id);
