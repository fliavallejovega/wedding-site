-- ── 041: dieta por curso en elecciones de menú ───────────────────────────────
-- Permite elegir plato clásico o vegetariano independientemente en cada curso.

ALTER TABLE public.guest_meal_choices
  ADD COLUMN IF NOT EXISTS entrada_diet text,
  ADD COLUMN IF NOT EXISTS principal_diet text,
  ADD COLUMN IF NOT EXISTS postre_diet text;

UPDATE public.guest_meal_choices
SET
  entrada_diet = CASE WHEN is_vegetarian THEN 'vegetarian' ELSE 'standard' END,
  principal_diet = CASE WHEN is_vegetarian THEN 'vegetarian' ELSE 'standard' END,
  postre_diet = CASE WHEN is_vegetarian THEN 'vegetarian' ELSE 'standard' END
WHERE entrada_diet IS NULL;

ALTER TABLE public.guest_meal_choices
  ALTER COLUMN entrada_diet SET NOT NULL,
  ALTER COLUMN principal_diet SET NOT NULL,
  ALTER COLUMN postre_diet SET NOT NULL;

ALTER TABLE public.guest_meal_choices
  DROP CONSTRAINT IF EXISTS guest_meal_choices_entrada_diet_check,
  DROP CONSTRAINT IF EXISTS guest_meal_choices_principal_diet_check,
  DROP CONSTRAINT IF EXISTS guest_meal_choices_postre_diet_check;

ALTER TABLE public.guest_meal_choices
  ADD CONSTRAINT guest_meal_choices_entrada_diet_check
    CHECK (entrada_diet IN ('standard', 'vegetarian')),
  ADD CONSTRAINT guest_meal_choices_principal_diet_check
    CHECK (principal_diet IN ('standard', 'vegetarian')),
  ADD CONSTRAINT guest_meal_choices_postre_diet_check
    CHECK (postre_diet IN ('standard', 'vegetarian'));

-- is_vegetarian = principal vegetariano (conteo de catering)
UPDATE public.guest_meal_choices
SET is_vegetarian = (principal_diet = 'vegetarian');
